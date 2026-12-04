# tamas-szabo.com

The website and blog at [tamas-szabo.com](https://tamas-szabo.com), built with
[Hugo](https://gohugo.io) and the [PaperMod](https://github.com/adityatelange/hugo-PaperMod)
theme.

This repo holds only the site. The demo apps under `/demos/<name>/` are built and
deployed from their own repos, and the AWS infrastructure (S3, CloudFront, the deploy
role) lives in [codazo-foundations](https://github.com/sztamas/codazo-foundations).

## Hugo version

Hugo **0.171.0**, the standard build (PaperMod needs no extended features). The version
is pinned in [`.hugo-version`](.hugo-version), which CI reads too, so local and CI builds
match. To change it, edit that file and the line above together.

Homebrew installs whatever is current, so check `hugo version` after installing, or
install the pinned release from [Hugo's releases page](https://github.com/gohugoio/hugo/releases/tag/v0.171.0).

## Getting started

```sh
git clone --recurse-submodules git@github.com:sztamas/tamas-szabo.com.git
```

In an existing clone without the theme:

```sh
git submodule update --init
```

## Local preview

```sh
hugo server -D
```

The site is then at http://localhost:1313/, drafts included. Drafts are only ever
previewed locally: the UAT and prod builds leave them out.

New post:

```sh
hugo new content posts/my-post.md
```

It starts as a draft. Set `draft = false` to publish it with the next release.

## Builds and environments

| Environment | Build | Address |
| --- | --- | --- |
| UAT | `hugo --minify --environment uat` | https://uat.tamas-szabo.com |
| Prod | `hugo --minify --environment production` | https://tamas-szabo.com |

The two builds differ only in `baseURL` (`config/uat/hugo.toml`). Everything else is in
`config/_default/hugo.toml`. UAT is kept out of search engines by an `X-Robots-Tag`
header at CloudFront, not by the build.

Pushing to `next_release` deploys to UAT. Merging to `main` deploys to prod.

## `/demos/` is shared

`content/demos/_index.md` is the demos list page, published at `/demos/`. The apps live
in the same bucket at `/demos/<name>/`, and the site deploy skips everything below
`demos/*/`. So never add a page under `content/demos/` other than `_index.md`: it would
never be published.

## Theme updates

PaperMod is a git submodule in `themes/PaperMod`, pinned to a commit. To update it:

```sh
git submodule update --remote themes/PaperMod
```

Then build, check the site locally, and commit the new submodule commit.
