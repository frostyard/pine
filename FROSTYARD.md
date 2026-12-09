# Frostyard downstream

The production branch is `frostyard/stable`. Upstream is `pmndre/pine`. The fork's `next` ref is reserved for upstream tracking. Merge a reviewed upstream release or upstream main into the production branch through a pull request. Run the host tests, the private delivery integration and a remote client smoke test before deploying the resulting SHA. Preserve installed commit IDs.

Frostyard policy ships separately from `frostyard/pine-delivery`. Pine exposes a trusted daemon module interface, transaction-bound owner decisions, keyed prompt submission, and an optional handler for plain owner messages in the main agent’s regular chats. A handled message records the original prompt, visible reply and any board admissions in one transaction. Frostyard’s proposal syntax and selection rules live in the delivery module. Agent profiles and credentials are provisioned on the service host.

The Frostyard clients workflow produces a Linux x64 AppImage, Debian package and browser bundle. Download the artifact for the desired commit. Connect the desktop app over SSH to the Pine account. The browser can pair through a running desktop client.
