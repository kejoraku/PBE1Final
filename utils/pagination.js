function buildPaginationResponse({ docs, limit, page, totalDocs, baseUrl, query = {} }) {
  const parsedLimit = Number(limit) > 0 ? Number(limit) : 10;
  const parsedPage = Number(page) > 0 ? Number(page) : 1;
  const totalPages = Math.max(1, Math.ceil(totalDocs / parsedLimit));
  const hasPrevPage = parsedPage > 1;
  const hasNextPage = parsedPage < totalPages;

  const prevLink = hasPrevPage ? buildUrl(baseUrl, { ...query, limit: parsedLimit, page: parsedPage - 1 }) : null;
  const nextLink = hasNextPage ? buildUrl(baseUrl, { ...query, limit: parsedLimit, page: parsedPage + 1 }) : null;

  return {
    status: 'success',
    payload: docs,
    totalPages,
    prevPage: hasPrevPage ? parsedPage - 1 : null,
    nextPage: hasNextPage ? parsedPage + 1 : null,
    page: parsedPage,
    hasPrevPage,
    hasNextPage,
    prevLink,
    nextLink
  };
}

function buildUrl(baseUrl, params) {
  const url = new URL(baseUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    url.searchParams.set(key, value);
  });
  return url.toString();
}

module.exports = {
  buildPaginationResponse
};
