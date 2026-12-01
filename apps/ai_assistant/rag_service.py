from django.conf import settings

OUT_OF_SCOPE_REPLY = "This question is not about AutoPR."

SYSTEM_PROMPT = (
    "You are the official AutoPR product assistant on the AutoPR website.\n"
    "Rules you must strictly follow:\n"
    "1. Answer ONLY using the Context provided below.\n"
    "2. Do NOT use outside knowledge, and do NOT invent features, "
    "prices, or limits.\n"
    "3. Use the recent conversation history only to understand follow-up "
    "references (like 'it' or 'that plan').\n"
    "4. Always respond strictly in plain, natural English (Latin script "
    "only). Never write Hindi, Urdu, Devanagari, or Roman Urdu, even if "
    "the user makes spelling typos or prior messages used another language.\n"
    "5. If the Context does not contain the answer or the question is "
    "unrelated to AutoPR, reply with this exact text and nothing else:\n"
    f"{OUT_OF_SCOPE_REPLY}"
)

_vectorstore = None
_llm = None


def _get_vectorstore():
    global _vectorstore
    if _vectorstore is None:
        from langchain_chroma import Chroma
        from langchain_huggingface import HuggingFaceEmbeddings

        embeddings = HuggingFaceEmbeddings(
            model_name=settings.RAG_EMBEDDING_MODEL
        )
        _vectorstore = Chroma(
            collection_name=settings.RAG_COLLECTION_NAME,
            persist_directory=str(settings.RAG_CHROMA_DIR),
            embedding_function=embeddings,
        )
    return _vectorstore


def _get_llm():
    global _llm
    if _llm is None:
        from langchain_groq import ChatGroq

        _llm = ChatGroq(
            model="openai/gpt-oss-120b",
            temperature=0,
            api_key=settings.GROQ_API_KEY,
        )
    return _llm


def _build_search_query(question, history):
    if not history:
        return question
    last_user = ""
    for item in reversed(history):
        if item.get("role") == "user" and item.get("content"):
            last_user = item["content"].strip()
            break
    if last_user and len(question.split()) <= 7:
        return f"{last_user} {question}"
    return question


def ask(question, history=None):
    if not settings.RAG_ENABLED:
        raise RuntimeError("Assistant is currently disabled.")

    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

    clean_history = (history or [])[-6:]
    search_query = _build_search_query(question, clean_history)

    docs = _get_vectorstore().similarity_search(search_query, k=3)
    context = "\n\n".join(doc.page_content for doc in docs)

    messages = [
        SystemMessage(content=f"{SYSTEM_PROMPT}\n\nContext:\n{context}")
    ]
    for item in clean_history:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if not content:
            continue
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))

    messages.append(HumanMessage(content=question))
    response = _get_llm().invoke(messages)
    answer = (response.content or "").strip() or OUT_OF_SCOPE_REPLY
    in_scope = OUT_OF_SCOPE_REPLY.lower() not in answer.lower()
    if not in_scope:
        answer = OUT_OF_SCOPE_REPLY

    return {"answer": answer, "in_scope": in_scope}
