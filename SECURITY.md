# Security Policy

## Supported versions

SlideBreeze is pre-alpha. Until version 1.0, only the latest published version receives security
fixes.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Use GitHub's private vulnerability reporting: go to the **Security** tab of this repository and
choose **Report a vulnerability**. Include:

- what the problem is and where it is,
- steps to reproduce it,
- the impact you expect.

We aim to acknowledge reports within a few days and will keep you updated until the issue is
resolved. With your permission, we will credit you in the release notes.

## Scope

Areas of special interest:

- The final HTML file making network requests it shouldn't.
- Text from `text.yaml` being interpreted as HTML or script.
- Paths in `presentation.json` or `text.yaml` reaching files outside the project.
- Code execution through content downloaded during the build.
