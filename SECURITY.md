# Security

## Supported versions

0.10.2 is the last version, and gets no fixes. The lightbox in [mermaid-kit](https://github.com/merfolk-js/mermaid-kit) does.

## Reporting a vulnerability

Report it privately through GitHub: on [mermaid-kit's **Security** tab](https://github.com/merfolk-js/mermaid-kit/security), choose **Report a vulnerability**. Please don't open a public issue for it.

Include the version, a page or diagram that shows the problem, and what an attacker could do with it.

The library copies SVG that Mermaid has already rendered and never parses diagram source itself, so most problems with untrusted diagram text belong to [Mermaid's security policy](https://github.com/mermaid-js/mermaid/security/policy) (see its `securityLevel` setting). If you're not sure which project it belongs to, report it here.
