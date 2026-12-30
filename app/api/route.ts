export function GET() {
  return Response.json({ ready: !!process.env.SARVAM_API_KEY });
}
