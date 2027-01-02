export const metadata = { title: "dawaa-clips: privacy" };

/** Public page, without login: Google asks for this link before the Drive app can go to production. */
export default function Privacy() {
  return (
    <main className="paper" lang="en">
      <h1>dawaa-clips: privacy</h1>
      <p>dawaa-clips is a personal tool. Its owner is its only user, and it is not offered to anyone else.</p>
      <p><strong>What it reads and writes:</strong> files in the owner&apos;s own Google Drive (videos, sounds and edit projects).</p>
      <p><strong>Why:</strong> to prepare and publish the owner&apos;s own videos.</p>
      <p><strong>Where the data goes:</strong> files are processed by the services the owner connected to the tool (GitHub Actions, Vercel, Notion, Claude, Buffer). Finished videos are published on the owner&apos;s Instagram account and Facebook Page, and on TikTok and YouTube if the owner turns them on.</p>
      <p><strong>What it never does:</strong> sell data, show ads, or use Google data to train AI models.</p>
      <p><strong>Stop access:</strong> remove the app in <a href="https://myaccount.google.com/connections">your Google account</a>. Files can be deleted in Google Drive.</p>
      <p><strong>Questions:</strong> open an issue on <a href="https://github.com/Lab-content/dawaa-clips-autopilot/issues">GitHub</a>.</p>
      <p className="small">Last updated: 2 January 2027</p>
    </main>
  );
}
