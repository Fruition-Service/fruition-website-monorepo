## What changed
One line. What a non-technical reviewer will see on the page.

## Review before publish
- [ ] Preview posted in the Slack thread: <!-- link to the thread reply, or "n/a, no Slack request" -->
- [ ] Josh or Edward approved in that thread
- [ ] PR approved on GitHub by Josh or Edward (this is what unlocks the merge; agents have no bypass)
- [ ] Live confirmation posted in the same thread after the merge

Preview URL: <!-- from the PR's Preview deployment link, or the Deploy run summary -->

## Checks
- [ ] `npm test && npm run typecheck && npm run lint`
- [ ] Checked at 375, 768 and 1440 wide if the change is visible
- [ ] Docs updated if a rule or command changed
