# NBMC Analytics Website

A multi-page website for **NBMC Analytics**, presenting the
organisation's work across research, data, technology, intelligence,
analytics, governance and outreach.

The website's central message is **"Data. Technology. Impact."** Its
purpose is to turn information into understanding and support informed
public decisions.

------------------------------------------------------------------------

## Contents

-   [Project overview](#project-overview)
-   [Website pages](#website-pages)
-   [Technology stack](#technology-stack)
-   [Project structure](#project-structure)
-   [Run locally](#run-locally)
-   [Design system](#design-system)
-   [Key interactions](#key-interactions)
-   [Social profiles](#social-profiles)
-   [Backend and integrations](#backend-and-integrations)
-   [Production checklist](#production-checklist)
-   [Development notes](#development-notes)

------------------------------------------------------------------------

## Project overview

NBMC Analytics is positioned at the intersection of research, data,
technology, intelligence and governance. The website communicates the
organisation's capabilities and application areas through an
editorial-style digital experience.

### Core capability areas

-   **Research and intelligence** --- collecting, structuring and
    interpreting information.
-   **Data operations** --- organising and preparing data for reliable
    use.
-   **Analytics and visualisation** --- analysing information and
    communicating patterns.
-   **Governance and public systems** --- supporting informed decisions
    about public systems.
-   **Outreach** --- applying research and insights across relevant
    contexts.

### Application areas

-   Elections
-   Sentiment
-   Governance
-   Outreach

The website is designed as a corporate and informational platform. It
does not define a public pricing catalogue or packaged service-level
agreements.

------------------------------------------------------------------------

## Website pages

  -----------------------------------------------------------------------
  File                                Purpose
  ----------------------------------- -----------------------------------
  `index.html`                        Main homepage and NBMC introduction

  `analytics.html`                    Analytics-focused page; currently
                                      documented as closely matching the
                                      homepage, so confirm its intended
                                      distinction before maintaining
                                      separate content

  `careers.html`                      Careers information, vacancies,
                                      role details and application
                                      experience

  `contact.html`                      Contact information and enquiry
                                      experience
  -----------------------------------------------------------------------

The site uses page-to-page navigation rather than relying only on a
single long-page layout.

------------------------------------------------------------------------

## Technology stack

### Frontend

-   HTML5
-   CSS3
-   Vanilla JavaScript
-   Three.js / Vanta where included by the existing implementation
-   Google Fonts for typography
-   Existing project-specific animation and interaction scripts

The frontend is built from individual HTML pages and shared or
page-specific CSS and JavaScript files. It is not a React or Next.js
application.

### Backend and data layer

The wider project uses or is being developed around:

-   Python
-   FastAPI
-   SQLAlchemy 2.x
-   PostgreSQL / Supabase
-   Uvicorn

**Important:** The presence of a frontend API URL or a planned backend
architecture does not, by itself, confirm that every endpoint is
currently operational or that production database connectivity has been
verified. Check the backend repository and deployment configuration
before relying on an integration.

------------------------------------------------------------------------

## Project structure

The following is a functional inventory of the website files. Exact
filenames and folders can vary between project versions; use the current
repository as the source of truth.

``` text
NBMC-Website/
├── index.html
├── analytics.html
├── careers.html
├── contact.html
│
├── style.css
├── script.js
│
├── home.css
├── home.js
├── intro.css
├── intro.js
│
├── globe.js
├── ballotix.css
├── ballotix.js
│
├── assets/
│   ├── logos and brand assets
│   └── geographic and other visual assets
│
└── tools/
    └── build-geo.js
```

Some pages also load additional stylesheets or scripts. Check the
`<link>` and `<script>` elements in each HTML file before moving or
renaming assets.

The India-insights atlas (`assets/nbmc-atlas-data.json`) powers two map
views in the homepage India section: a state-level Lok Sabha aggregate
and a constituency-level map. The constituency geometry and victory
margins live in `assets/pc-data.json`, built by
`tools/build-pc-map.mjs` from DataMeet parliamentary-constituency
boundaries (CC0) and ECI-derived candidate results. Re-run that builder
only when the source boundary or results files change.

------------------------------------------------------------------------

## Run locally

This is a static HTML/CSS/JavaScript frontend. You can run it locally
using Python's built-in HTTP server.

### 1. Open the project folder

Open the website's root folder in VS Code.

### 2. Start the local server

Open the VS Code terminal and run:

``` bash
python -m http.server 5500
```

If your system uses the Python launcher on Windows, this also works:

``` powershell
py -m http.server 5500
```

### 3. Open the website

Visit:

``` text
http://localhost:5500
```

Open `index.html` through the local server. Do not rely on opening the
HTML file directly with a `file://` URL, because some browser features
and resource requests behave differently outside an HTTP server.

### 4. Stop the server

Press `Ctrl + C` in the terminal.

------------------------------------------------------------------------

## Design system

The website follows a restrained, bright editorial visual direction.

### Visual principles

-   Warm white, ivory and cream as the primary surfaces.
-   Matte red used as a controlled accent.
-   Black for contrast, typography and selected interface elements.
-   Strong typographic hierarchy and deliberate line breaks.
-   Generous but consistent spacing.
-   Refined hover states and purposeful motion.
-   Responsive layouts for desktop, tablet and mobile.

### Design priorities

1.  Preserve the established NBMC identity across all pages.
2.  Keep animations useful and avoid motion that distracts from content.
3.  Maintain consistent navigation, buttons, contact treatments and
    footer patterns.
4.  Ensure text remains legible at narrow viewport widths.
5.  Respect `prefers-reduced-motion` and provide usable fallbacks where
    applicable.

------------------------------------------------------------------------

## Key interactions

The site includes or is designed around the following experiences. Their
operational state should be checked in the current source and browser
before release.

### Homepage

-   Editorial hero messaging and scroll-based storytelling.
-   Research and capability sections.
-   Interactive geographic / globe-oriented visualisation.
-   Animated transitions and cursor-responsive effects.
-   Calls to action linking to other site pages.

### Careers

-   Careers hero: **"Curious minds. Meaningful work."**
-   "Find your fit" animated text interaction.
-   Vacancy listing and role details.
-   Application modal and form.
-   Vacancy data is intended to come from the backend when the API
    integration is enabled.

### Contact

-   Contact-focused hero and enquiry experience.
-   Enquiry fields for contact details, organisation, enquiry category
    and project information.
-   Social profile links.

Do not describe a form as successfully submitting data unless the
corresponding API or mail integration has been tested end to end.

------------------------------------------------------------------------

## Social profiles

Official NBMC profiles supplied for the website:

-   **LinkedIn:**
    https://www.linkedin.com/company/newbharatmediacommunication/
-   **Facebook:**
    https://www.facebook.com/share/1EGJzWn5s8/?mibextid=wwXIfr
-   **Instagram:** https://www.instagram.com/nbmcanalytics

External profile links should open in a new tab and use appropriate
`rel="noopener noreferrer"` attributes when `target="_blank"` is used.

------------------------------------------------------------------------

## Backend and integrations

The frontend and backend are separate responsibilities.

### Careers application workflow

The intended workflow is:

1.  Retrieve published vacancies from the backend.
2.  Render vacancies using the existing vacancy-card design.
3.  Preserve each vacancy's actual database ID.
4.  Open the existing role detail / application experience.
5.  Submit the application with the correct job ID and applicant
    details.
6.  Handle loading, validation, success and failure states truthfully.

The application experience includes personal details, contact details,
optional profile links, an introduction, a PDF resume and consent. The
supplied project brief specifies a 5 MB resume limit; validate file type
and size on both client and server.

### Contact enquiry workflow

The contact page includes an enquiry form. Confirm whether the current
frontend is connected to a live endpoint. If it is not, do not present
the form as a working database-backed submission.

### Security requirements

-   Never commit database credentials, API secrets, SMTP passwords or
    private tokens.
-   Keep privileged credentials on the server.
-   Use environment variables for deployment configuration.
-   Validate all submitted data on the backend.
-   Restrict CORS to the intended website origins.
-   Use HTTPS in production.
-   Apply appropriate spam protection and rate limiting to public forms.
-   Handle uploaded resumes securely and define access and retention
    rules.

------------------------------------------------------------------------

## Production checklist

Before publishing or updating the production site, verify:

-   [ ] All four HTML pages load correctly.
-   [ ] Internal navigation and footer links point to the correct pages.
-   [ ] CSS, JavaScript, fonts, logos and other assets load without 404
    errors.
-   [ ] Social links point to the official NBMC profiles.
-   [ ] Email addresses, legal pages and contact details are confirmed.
-   [ ] Careers vacancies load from the intended data source.
-   [ ] Application submissions preserve the correct job ID.
-   [ ] Contact form behavior is verified against its actual endpoint.
-   [ ] Forms show accurate loading, success and error states.
-   [ ] Resume uploads are validated on both client and server.
-   [ ] No secrets or privileged credentials are exposed in frontend
    files.
-   [ ] Desktop, tablet and mobile layouts are tested.
-   [ ] Keyboard navigation, focus states, labels and contrast are
    usable.
-   [ ] Reduced-motion preferences are respected.
-   [ ] No horizontal overflow, broken assets or uncaught browser errors
    remain.
-   [ ] The production frontend uses the correct HTTPS API base URL.
-   [ ] CORS and deployment access settings are verified.

------------------------------------------------------------------------

## Development notes

This project is an existing website that is being incrementally
improved. Preserve working design and behavior when making changes.

-   Inspect the current implementation before editing.
-   Make small, focused changes rather than rewriting entire files.
-   Preserve existing IDs, classes, animation hooks, form behavior and
    backend contracts unless a change is required.
-   Avoid broad CSS selectors when a page-specific selector is
    sufficient.
-   Remove duplicate or overridden CSS only after confirming that the
    declarations have no effect on the rendered site.
-   Test the affected page at desktop, tablet and mobile sizes after
    each meaningful change.
-   Keep frontend design work separate from backend changes unless both
    are explicitly in scope.

------------------------------------------------------------------------

## Deployment

The project has used or targeted separate frontend and backend hosting.
Previous project context mentions Vercel for the frontend and Render for
the backend, but the current deployment configuration must be checked in
the relevant hosting dashboards and repository configuration.

Before deployment, confirm:

-   The correct frontend root directory and build/output settings.
-   The correct public API base URL.
-   Environment variables and secrets are configured in the hosting
    platform.
-   The backend allows requests from the deployed frontend origin.
-   The deployed site is publicly accessible as intended.
-   Forms, assets and animations work on the actual production URL, not
    only on localhost.

------------------------------------------------------------------------

**NBMC Analytics**\
*Data. Technology. Impact.*
