from rest_framework.permissions import BasePermission


class IsJobOwner(BasePermission):
    def has_object_permission(self, request, veiw, obj):
        return obj.user == request.user
