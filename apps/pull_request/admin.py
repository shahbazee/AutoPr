from django.contrib import admin

from .models import PRComment, PullRequest

admin.site.register(PullRequest)
admin.site.register(PRComment)
