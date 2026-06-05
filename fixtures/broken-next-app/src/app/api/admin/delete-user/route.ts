export async function POST(request: Request) {
  const { userId } = await request.json();

  return Response.json({
    deleted: userId,
  });
}
