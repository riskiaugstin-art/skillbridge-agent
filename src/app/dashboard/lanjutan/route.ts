// Bookmarks from earlier versions land in the current Plan workspace.
export function GET() {
  return new Response(null, { status: 308, headers: { Location: "/dashboard#agen" } });
}
