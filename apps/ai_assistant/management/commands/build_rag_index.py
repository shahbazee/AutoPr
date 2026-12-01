import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Build Chroma index from the AutoPR knowledge PDF."

    def handle(self, *args, **options):
        if not settings.RAG_ENABLED:
            raise CommandError("RAG_ENABLED is False. Enable it in .env.")

        pdf_path = Path(settings.RAG_PDF_PATH)
        if not pdf_path.is_file():
            raise CommandError(f"PDF not found: {pdf_path}")

        import chromadb
        from langchain_chroma import Chroma
        from langchain_community.document_loaders import PyPDFLoader
        from langchain_huggingface import HuggingFaceEmbeddings
        from langchain_text_splitters import RecursiveCharacterTextSplitter

        pages = PyPDFLoader(str(pdf_path)).load()
        full_text = "\n".join(p.page_content for p in pages)
        qa_blocks = [
            b.strip()
            for b in re.split(r"\n(?=Q\d+\.)", full_text)
            if b.strip()
        ]
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50,
        )
        chunks = splitter.create_documents(qa_blocks)

        chroma_dir = Path(settings.RAG_CHROMA_DIR)
        chroma_dir.mkdir(parents=True, exist_ok=True)
        collection_name = settings.RAG_COLLECTION_NAME

        client = chromadb.PersistentClient(path=str(chroma_dir))
        existing = {
            c if isinstance(c, str) else c.name
            for c in client.list_collections()
        }
        if collection_name in existing:
            client.delete_collection(name=collection_name)

        embeddings = HuggingFaceEmbeddings(
            model_name=settings.RAG_EMBEDDING_MODEL
        )
        Chroma.from_documents(
            documents=chunks,
            embedding=embeddings,
            collection_name=collection_name,
            persist_directory=str(chroma_dir),
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Indexed {len(chunks)} chunks from {len(pages)} pages "
                f"into '{collection_name}'."
            )
        )
