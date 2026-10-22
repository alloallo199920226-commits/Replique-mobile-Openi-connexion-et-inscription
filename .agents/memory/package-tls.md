---
name: Trusted TLS for Python package updates
description: Package installation can fail with UnknownIssuer despite native TLS in this environment.
---

If the Python package installation tool reports `UnknownIssuer`, do not disable certificate verification or add an insecure-host exception.

**Why:** The normal installer and native TLS both failed to recognize the workspace's trusted CA, whereas explicitly using its certificate bundle succeeded.

**How to apply:** Verify `/etc/ssl/certs/ca-certificates.crt` exists, then use that trusted bundle through `SSL_CERT_FILE` for the package command. Do not print environment contents or bypass the package firewall.
