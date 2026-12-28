# Santhosh Gandhi — Portfolio

A responsive, cinematic portfolio built in vanilla HTML, CSS and JavaScript. The opening uses a scroll-driven portrait transition, with project case studies, experience, skills and contact sections. The portrait and fonts are served locally.

## Develop locally
Run `python -m http.server 8000` from the repository root, then open http://localhost:8000.

## Deployment
Deploy the repository root from the GitHub Pages publishing branch. Retain `CNAME` for the existing custom domain and `assets/Santhosh.pdf` for the résumé download.

## Video-frame hero (optional)
The default hero uses the supplied still portrait. If adding a real rendered video frame sequence, export numbered WebP frames and a matching `manifest.json`, then set the hero section's `data-frame-manifest` attribute to its URL. The included `scroll-sequence.js` supports bounded loading and reduced motion.
