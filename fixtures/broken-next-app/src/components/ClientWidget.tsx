"use client";

const openAiKey = "sk-proj-launchguardfixture000000000000000000000000";
const supabaseServiceRole = "service_role_fixture_should_never_be_public";

export function ClientWidget() {
  return (
    <main>
      <h1>Broken launch fixture</h1>
      <p>{openAiKey.slice(0, 8)}</p>
      <p>{supabaseServiceRole}</p>
    </main>
  );
}
