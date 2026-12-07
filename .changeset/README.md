# Changesets

Every user-visible change needs a changeset. Run:

```bash
pnpm changeset
```

Pick the packages you changed, the kind of bump (patch, minor, major) and write a short summary for
the changelog. Commit the generated file with your change.

`slidebreeze` and `create-slidebreeze` are always released with the same version: they are
`"fixed"` together in `config.json`.
