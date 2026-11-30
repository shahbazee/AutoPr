from django.contrib import admin

from .models import Job, JobEvent, LLMCall

admin.site.register(Job)
admin.site.register(JobEvent)
admin.site.register(LLMCall)
