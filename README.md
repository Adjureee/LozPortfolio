<div align="center">

<a href="https://johnlozada.is-a.dev">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/card.jpg">
    <img src="docs/card.webp" width="100%" alt="The home page. A card with a photo of John Lyold Lozada drops in on a strap. A hand pulls it down, and the logos of 15 technologies fly out and stay around it.">
  </picture>
</a>

# John Lyold Lozada

**A portfolio drawn in points of light, where the lights are real work.**

[**johnlozada.is-a.dev**](https://johnlozada.is-a.dev)

[Projects](https://johnlozada.is-a.dev/#projects) · [Experience](https://johnlozada.is-a.dev/#experience) · [Achievements](https://johnlozada.is-a.dev/#achievements) · [Contact](https://johnlozada.is-a.dev/#contact)

</div>

Pull the card down and let go. Every logo that flies out is a technology that one of the projects, or this site, really uses. Point at one to see where.

## Pull out a project

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/inside.jpg">
  <img src="docs/inside.webp" width="100%" alt="A round vault with rings of projects. A hand pulls the project SupplyBridge out. It turns into a stack of boards, one per folder, and the folder app is lifted out with its 25 files.">
</picture>

The projects stand in a vault, with one ring per school year and one for open source. Turn a ring and pull a project down. If its code is public, it opens as a model of its own files and commits:

| What you see | What it stands for |
|---|---|
| A block | One source file. A bigger file is a taller block, and the colour is its language |
| A board | One folder. Click it to lift it out, click a file to open it on GitHub |
| A light in the ring | One commit, on its date. Mine are bright, my team's are dim |
| Dragging the ring | Going back in time through the commits |

The site reads these from GitHub once a day.

## More to touch

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/bench.jpg">
        <img src="docs/bench.webp" width="100%" alt="mcp-bench reads the text of a tool. Hidden orders light up in red and the score drops from 100 to 44.">
      </picture>
      <br><b>mcp-bench, live</b><br>
      Change a text that an AI would read, and see <a href="https://github.com/Adjureee/mcp-bench">mcp-bench</a> find the orders hidden in it. It runs in the page.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/lockers.jpg">
        <img src="docs/lockers.webp" width="100%" alt="Two lockers. A hand pulls a card through the reader, the first door closes and the second one opens.">
      </picture>
      <br><b>Experience</b><br>
      Pull the card through the reader to open the next locker, or swing a door by hand.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/street.jpg">
        <img src="docs/street.webp" width="100%" alt="A wet street at night, drawn in dots. The view turns, walks up to a big screen, and the screen shows the photo of the event ByteFest.">
      </picture>
      <br><b>Achievements</b><br>
      Scroll to walk down the street, drag to look around. A screen comes on when you get near.
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/hand.jpg">
        <img src="docs/hand.webp" width="100%" alt="Someone writes in the contact form. Each letter lands as a light in an open hand. After sending, the lights fly away.">
      </picture>
      <br><b>Contact</b><br>
      Each letter you write is a light in my hand. They fly off only after the server has your message.
    </td>
  </tr>
</table>

Press <kbd>Ctrl</kbd> <kbd>K</kbd> (or <kbd>⌘</kbd> <kbd>K</kbd>) to jump to any place or project.

Everything can be done by mouse, touch or keyboard. The page stands still when your system asks for less motion, and without WebGL2 or JavaScript it is a normal page of text and pictures.

## How it works

```mermaid
flowchart LR
  D["Dashboard<br/>/dashboard"] -->|edit| S[("Supabase")]
  D -->|images| C["Cloudinary"]
  S -->|"projects, experience,<br/>achievements"| P["The page<br/>Next.js"]
  C --> P
  G["GitHub"] -->|"commits and files,<br/>read once a day"| P
  P --> W["Points of light<br/>WebGL2"]
  P --> T["Normal page<br/>text and pictures"]
  W --> V(("Visitor"))
  T --> V
  V -->|"message, limited<br/>per sender"| S
```

- **No 3D library.** The points, the card, the vault and the street are drawn with plain WebGL2 in [`src/components/signal`](src/components/signal). If the frames get slow, the page lowers the detail by itself.
- **The dashboard feeds everything.** A project saved there gets its place in the vault and its own case-study page, without touching the code.
- **It keeps working when something is down.** Without Supabase, visitors see the last good version. Without GitHub, the page uses the dated copy in [`evidence.json`](src/data/evidence.json).
- **The dashboard is private.** Only a signed-in user listed in `admin_profiles` gets in, and its pages are never cached.

| Part | Made with |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Drawing | WebGL2 and GLSL, no 3D library |
| Styling | Tailwind CSS, plain CSS |
| Content and sign-in | Supabase (Postgres, Auth, Row Level Security) |
| Images | Cloudinary |
| Visitor map in the dashboard | Mapbox GL JS |
| Hosting | Vercel |

<details>
<summary><b>Where things are</b></summary>

```text
src/app/                   Routes, share picture, server actions
src/components/signal/     The home page
  engine/                  Drawing and movement: card, vault, lockers, walk, letters
  scenes/                  What each place looks like
  bench/                   The checks of mcp-bench
src/components/public/     Contact form, command menu
src/components/dashboard/  Dashboard
src/lib/                   Content, GitHub data, Supabase clients
verify/                    Tests of the rules behind the page
supabase/schema.sql        Database setup
```

</details>

## Run it yourself

You need Node.js 20 or newer (22.18 for the tests), a Supabase project, and a Cloudinary account to upload images.

```bash
git clone https://github.com/Adjureee/LozPortfolio.git
cd LozPortfolio
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Content and sign-in. Needed to run and to build |
| `SUPABASE_SERVICE_ROLE_KEY` | Saving in the dashboard and contact messages. Server only, never share it |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `NEXT_PUBLIC_SITE_URL` | Links for search engines and share pictures |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | The visitor map |

> [!NOTE]
> `supabase/schema.sql` is behind the live database. It does not create the tables `achievements`, `messages` and `visitors` yet, nor some newer columns, so a fresh copy needs those added by hand.

On Vercel, set the same variables in the project settings.

## Tests

The rules behind the page are tested without a browser: the strap never tears, a ring always comes to rest facing you, mcp-bench gives the same answers as the original, and no light leaves the hand before the server says yes.

```bash
node --test verify/*.test.mjs
npm run typecheck
npm run lint
npm run build
```

To renew the saved GitHub copy (no key needed):

```bash
node scripts/save-evidence.mjs Adjureee <owner/name> [owner/name ...]
```

## Credits

The checks in [`src/components/signal/bench`](src/components/signal/bench) come from [mcp-bench](https://github.com/Adjureee/mcp-bench) (MIT). The outlines of the logos come from [Simple Icons](https://simpleicons.org) (CC0), and the logos belong to their owners.
