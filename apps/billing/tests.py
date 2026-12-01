from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.billing.models import CreditBalance, Plan, UsageRecord
from apps.jobs.models import Job
from apps.repo.models import Repository

User = get_user_model()


class BillingViewsTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="billuser", email="billuser@example.com", password="x"
        )
        self.other = User.objects.create_user(
            username="other", email="other@example.com", password="x"
        )
        self.plan = Plan.objects.create(
            name="Pro",
            monthly_credit_limit=Decimal("10.000000"),
            max_jobs_per_day=20,
            max_concurrent_jobs=3,
        )
        self.repo = Repository.objects.create(
            owner=self.user,
            github_id=3001,
            full_name="billuser/app",
            default_branch="main",
            clone_url="https://github.com/billuser/app.git",
            is_private=False,
        )
        self.job = Job.objects.create(
            user=self.user,
            repository=self.repo,
            task_text="Fix billing bug",
        )

    def test_balance_requires_auth_and_returns_plan_metadata(self):
        unauth = self.client.get("/api/billing/balance/")
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.user)
        missing = self.client.get("/api/billing/balance/")
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        CreditBalance.objects.create(
            user=self.user,
            plan=self.plan,
            balance=Decimal("4.500000"),
            period_start=now,
            period_end=now + timedelta(days=30),
        )
        ok = self.client.get("/api/billing/balance/")
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertEqual(ok.data["plan_name"], "Pro")
        self.assertEqual(ok.data["balance"], "4.500000")
        self.assertEqual(ok.data["max_jobs_per_day"], 20)

    def test_usage_list_isolates_user_and_filters_dates(self):
        UsageRecord.objects.create(
            user=self.user,
            job=self.job,
            llm_cost=Decimal("0.001000"),
            amount_charged=Decimal("0.001200"),
        )
        UsageRecord.objects.create(
            user=self.other,
            job=self.job,
            llm_cost=Decimal("0.005000"),
            amount_charged=Decimal("0.006000"),
        )

        self.client.force_authenticate(user=self.user)
        res = self.client.get("/api/billing/usage/?from=bad-date")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["amount_charged"], "0.001200")

        future = (timezone.localdate() + timedelta(days=2)).isoformat()
        empty = self.client.get(f"/api/billing/usage/?from={future}")
        self.assertEqual(empty.status_code, status.HTTP_200_OK)
        self.assertEqual(len(empty.data), 0)
