import logging
from django.core.exceptions import PermissionDenied, ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("medicloude.errors")


def custom_exception_handler(exc, context):
    if isinstance(exc, PermissionError):
        return Response(
            {"success": False, "message": str(exc) or "Forbidden", "code": "FORBIDDEN"},
            status=status.HTTP_403_FORBIDDEN,
        )
    if isinstance(exc, ValueError):
        return Response(
            {"success": False, "message": str(exc), "code": "BAD_REQUEST"},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if isinstance(exc, IntegrityError):
        logger.warning('"Database integrity constraint violation"')
        return Response(
            {"success": False, "message": "Duplicate or conflicting record", "code": "CONFLICT"},
            status=status.HTTP_409_CONFLICT,
        )
    if isinstance(exc, (DjangoValidationError,)):
        return Response(
            {"success": False, "message": "Validation failed", "errors": exc.messages, "code": "VALIDATION_ERROR"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data
        msg = "Request failed"
        errors = None
        if isinstance(detail, dict):
            if "detail" in detail:
                msg = str(detail["detail"])
            else:
                msg = "Validation failed"
                errors = detail
        elif isinstance(detail, list):
            msg = "; ".join(str(x) for x in detail)

        payload = {"success": False, "message": msg}
        if errors is not None:
            payload["errors"] = errors
        response.data = payload
        return response

    if isinstance(exc, PermissionDenied):
        return Response({"success": False, "message": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

    logger.error(f'"Unhandled server error: {type(exc).__name__}"')
    return Response(
        {"success": False, "message": "An internal server error occurred", "code": "INTERNAL_ERROR"},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
