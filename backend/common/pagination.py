from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class MediCloudePagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "per_page"
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response(
            {
                "success": True,
                "message": "Success",
                "data": data,
                "meta": {
                    "page": self.page.number,
                    "per_page": self.get_page_size(self.request) or self.page_size,
                    "total": self.page.paginator.count,
                    "pages": self.page.paginator.num_pages,
                },
            }
        )
