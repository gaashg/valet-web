import { api as defaultApi, run, type createApi } from "./client";

type Api = ReturnType<typeof createApi>;

/**
 * Upload one floor's plan. The image itself is the request body, with its
 * own type, so the server needs no multipart parser (design 7.2).
 */
export function uploadPlan(floor: string, image: Blob, client: Api = defaultApi) {
  return run(
    client.PUT("/api/admin/maps/floors/{floor}/image", {
      params: { path: { floor } },
      // The generated type says string; any BodyInit goes through as is.
      body: image as unknown as string,
      bodySerializer: (body) => body,
      headers: { "Content-Type": image.type },
    }),
  );
}
