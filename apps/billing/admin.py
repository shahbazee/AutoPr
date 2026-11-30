from django.contrib import admin

from .models import CreditBalance, Plan, UsageRecord

admin.site.register(Plan)
admin.site.register(CreditBalance)
admin.site.register(UsageRecord)
