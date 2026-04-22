export type PaginationParams = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
};

export type PaginationOptions = {
  defaultPageSize?: number;
  maxPageSize?: number;
};

export function parsePagination(
  searchParams: URLSearchParams,
  options: PaginationOptions = {},
): PaginationParams {
  const { defaultPageSize = 20, maxPageSize = 100 } = options;

  const pageRaw = parseInt(searchParams.get("page") ?? "", 10);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;

  const pageSizeRaw = parseInt(searchParams.get("pageSize") ?? "", 10);
  const pageSize = Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1
    ? Math.min(pageSizeRaw, maxPageSize)
    : defaultPageSize;

  const skip = (page - 1) * pageSize;
  // Fetch one extra row so callers can detect hasMore without a COUNT query.
  const take = pageSize + 1;

  return { page, pageSize, skip, take };
}

export type PageResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export function buildPageResult<T>(
  rows: T[],
  params: PaginationParams,
): PageResult<T> {
  const hasMore = rows.length > params.pageSize;
  const items = hasMore ? rows.slice(0, params.pageSize) : rows;
  return {
    items,
    page: params.page,
    pageSize: params.pageSize,
    hasMore,
  };
}
