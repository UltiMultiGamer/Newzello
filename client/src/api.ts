/** Единственная точка доступа клиента к серверу: GraphQL через API Gateway. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export class GraphQLClient {
  constructor(
    private readonly endpoint: string,
    private readonly getToken: () => string | null,
  ) {}

  async request<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const token = this.getToken();
    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query, variables }),
      });
    } catch {
      throw new ApiError('Сервер недоступен. Проверьте подключение и повторите попытку.');
    }
    const json = (await response.json().catch(() => null)) as {
      data?: T;
      errors?: { message: string; extensions?: { code?: string } }[];
    } | null;
    if (!json) throw new ApiError(`Ошибка сервера (${response.status})`);
    if (json.errors?.length) {
      const [first] = json.errors;
      throw new ApiError(first.message, first.extensions?.code);
    }
    return json.data as T;
  }
}
