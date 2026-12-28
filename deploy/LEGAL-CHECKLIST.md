# Legal pages: sources and open legal points

The Terms of Service (`/terms`) and the Privacy Policy (`/privacy`), in English and
French (`?lang=en` / `?lang=fr`), have no placeholder left since 28 December 2026.
They are **not** legally reviewed: do not present them as approved or compliant.

Operator details are in the `LEGAL` object of
`apps/frontend/src/components/legal/legal.page.tsx`. Change the `en` **and** `fr`
texts together, and update `lastUpdated`.

## Confirmed (already in the pages)

| Fact | Value | Source |
| --- | --- | --- |
| Product name | Tayra Social | Operator |
| Operator | An individual (natural person), not a company | Operator |
| Trading name | Maison Tayra (a trading name, not a legal entity) | Operator |
| Contact email | maisontayra@gmail.com (support handled manually, Gmail) | Operator |
| Governing law | Morocco | Operator |
| Data protection law | Moroccan Law No. 09-08 | Operator |
| Email sending | None: no email provider configured, no automatic emails | Production audit (2026-11-19) |
| AI features | None: no AI provider configured | Production audit |
| Token encryption | Off: tokens stored without application-level encryption | Production audit |
| Sign-in | Email and password only (Google / GitHub not configured) | Production audit |
| Backups | Pre-deployment only, 7 most recent kept, 90 days at most except the newest | `deploy/vps/backup.sh`, `deploy/vps/backup-prune.sh` (daily, `/etc/cron.daily/tayra-backup-prune`) |
| Proxy logs | Weekly rotation: access logs ~5 weeks, error logs ~11 weeks | Production (Nginx Proxy Manager logrotate) |
| Application logs | Removed when the container is recreated (each deploy) | Production |
| Automatic purge | Daily job erases deleted posts, media (with files), channels, users and workspaces 90 days after deletion; on in production (`PURGE_DELETED_DATA=true`, 2026-11-19) | Code (`data.purge.service.ts`, PR #10) + production (PR #11) |
| Analytics / tracking | None enabled: no Plausible, Dub, GTM, Meta pixel, Sentry, ChatBase, billing or attribution tool (each loads only when its env variable is set) | Live page config (2026-11-19) |
| AI app / MCP authorisations | Refused as soon as the user or the workspace is deleted | Code (`oauth.repository.ts` `findByAccessToken`) |
| Server location | Paris, France | Operator, and the IP address (2026-12-28) |

## Decisions by the operator (28 December 2026)

- **CNDP**: the pages name the law and the CNDP and make no claim about
  a declaration, an authorisation or cover for transfers. Add the receipt number and
  date once there is one.
- **Courts**: no city is named, only the courts that have jurisdiction under Moroccan law.
- **Backups**: 90 days at most, the newest always kept.
- **Support emails**: until the request is resolved, then deleted within 90 days, by hand.
- **RC / ICE / IF**: the operator has none.

## Points for legal review

- CNDP: whether a **declaration or an authorisation** is required for this processing
  (Law 09-08), and its reference.
- **Transfers abroad**: Hostinger (Paris), Cloudflare, Meta, TikTok, and Google (Gmail)
  for support emails.
- The **legal bases** stated for each purpose and the description of data-subject
  rights (information, access, rectification, opposition) against Law 09-08.
- Whether the description of account deletion as **pseudonymisation** (MD5) and the
  list of data kept after deletion are sufficient, or whether the deletion process
  must change before publication.
- Whether a **liability cap** should be added to the Terms (none is stated; none was
  confirmed), and the wording of the disclaimer under Moroccan law.
- Whether to name a **court**, and any mandatory mediation step.
- Whether the English or the French version prevails in case of conflict (the Terms
  currently say both have the same meaning).
- **Manual procedures** behind the email requests the policy offers (copy of data,
  erasure before the 90 days): none is written or tested yet. The text only promises to
  review and reply, not a result.
- Response time for data-subject requests (the policy refers to the time limits of
  the applicable law).
- Whether an individual operator with no RC / ICE / IF needs a registration (e.g.
  auto-entrepreneur status) to run the Service, and must then publish those
  identifiers.
