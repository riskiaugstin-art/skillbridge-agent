export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const location = /^[\w-]{1,100}$/.test(id) ? "/dashboard#review/" + id : "/dashboard#materi";
  return new Response(null, { status: 308, headers: { Location: location } });
}
