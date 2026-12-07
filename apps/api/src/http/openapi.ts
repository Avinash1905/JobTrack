export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface OpenApiRouteDoc {
  method: HttpMethod;
  path: string;
  summary: string;
  description?: string;
  tags: string[];
  requiresAuth?: boolean;
  requestBodyDescription?: string;
  responses: Record<string, { description: string }>;
}

export class OpenApiRegistry {
  private readonly routes: OpenApiRouteDoc[] = [];

  register(route: OpenApiRouteDoc): void {
    this.routes.push(route);
  }

  registerMany(routes: readonly OpenApiRouteDoc[]): void {
    for (const r of routes) {
      this.register(r);
    }
  }

  listRoutes(): readonly OpenApiRouteDoc[] {
    return this.routes;
  }

  buildDocument(title = 'JobTrack API', version = '1.0.0'): Record<string, unknown> {
    const paths: Record<string, Record<string, unknown>> = {};
    for (const route of this.routes) {
      const openApiPath = route.path.replace(/:([a-zA-Z0-9_]+)/g, '{$1}');
      if (!paths[openApiPath]) {
        paths[openApiPath] = {};
      }
      paths[openApiPath][route.method] = {
        summary: route.summary,
        ...(route.description ? { description: route.description } : {}),
        tags: route.tags,
        ...(route.requiresAuth ? { security: [{ bearerAuth: [] }] } : {}),
        ...(route.requestBodyDescription
          ? {
              requestBody: {
                required: true,
                description: route.requestBodyDescription,
                content: { 'application/json': { schema: { type: 'object' } } },
              },
            }
          : {}),
        responses: route.responses,
      };
    }

    return {
      openapi: '3.1.0',
      info: {
        title,
        version,
        description:
          'REST API specification for JobTrack career management, recruiting, and placement platform.',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
          apiKeyAuth: {
            type: 'apiKey',
            in: 'header',
            name: 'X-API-Key',
          },
        },
      },
      paths,
    };
  }
}
