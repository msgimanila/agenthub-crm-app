import { authenticate } from "./actions";

export const dynamic = "force-dynamic";

type Search = Promise<{ error?: string; info?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const { error, info } = await searchParams;
  return (
    <main className="page">
      <h1>CRM sign in</h1>
      <p>Sign in to see your contacts and make the key that connects them to Agent Hub.</p>

      {error && <p role="alert" className="notice error">{error}</p>}
      {info && <p role="status" className="notice">{info}</p>}

      <form action={authenticate} className="stack">
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password (at least 8 characters)
          <input name="password" type="password" autoComplete="current-password" minLength={8} required />
        </label>
        <div className="row">
          <button name="intent" value="signin" type="submit">Sign in</button>
          <button name="intent" value="signup" type="submit" className="secondary">Create account</button>
        </div>
      </form>
    </main>
  );
}
