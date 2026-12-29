# Nivarana management design system

Scope: every management, staff, patient portal and authentication screen, including protected print pages. Public website routes, shared public styles and assets are excluded. The supplied image is the colour authority. `awesome-design` and `design-md` were applied using the installed IBM reference for practical enterprise form/table hierarchy; IBM colours and fonts are deliberately superseded by the user's palette and the existing installed typography.

## Palette and roles

| Token | Colour | Role |
| --- | --- | --- |
| Navy | `#1D3557` | Primary text, navigation, primary controls |
| Cream | `#F1FAEE` | Workspace canvas and inverse navigation text |
| Aqua | `#A8DADC` | Selected navigation, light information surfaces, table rules |
| Steel blue | `#457B9D` | Focus indication, borders and chart series |
| Red | `#E63946` | Active-navigation accent, urgent/error border and large accent marks |

White remains the neutral form/card/paper surface. Derived navy `#415D75` provides secondary text; derived red `#A51D30` is used for readable small error text and destructive controls. Do not use palette red as normal white-on-red small text or aqua as body text on cream. State labels remain visible: colour alone never conveys clinical/payment status.

## Components

Retain Inter body and Manrope headings. Forms use explicit labels, 6px corners, clear navy text and persistent 3px focus outlines. Primary actions are navy/cream; secondary actions are white with blue borders. Keep destructive actions visibly named and confirmed by their existing domain rules. Cards and tables use restrained borders and spacious reading rhythm rather than public-site glass effects. Navigation uses aqua selected state, navy label and red leading rule with `aria-current=page`.

Status badges use this palette within management only. Auth artwork receives a navy treatment. Charts use navy/blue on aqua grids. On paper, use white with navy text and retain clinical/financial privacy exclusions; coloured controls/navigation stay outside print.

## Isolation contract

All new colour/style selectors begin with `.management-theme`; no new global `html`, `body`, `:root` or public theme edits are permitted. `PortalShell` covers admin/patient workspaces; dedicated staff/reception/laboratory/pharmacy/inpatient layouts cover print/detail routes that do not mount it. Auth has its own wrapper. Nursing and IP billing use the same theme. Shared button and badge visual overrides operate only inside that wrapper, even after client navigation back to the public site. Only `.management-sidebar` receives the inverse navigation treatment.

## Full active scope

The thread goal includes both this UI work and the remaining hospital modules. Prescription/pharmacy catalogue, batch stock, partial dispensing and approved substitutions; IP admissions/bed transfers; nursing/observations/MAR; IP charges, payer/deposit handling, discharge summary and department clearances; roles/task routing/reporting are implemented and verified as recorded in `docs/hms-expansion.md`. A theme-only change would not have completed that larger goal.

Real medicine/test catalogues, prescribing/administration policies, clinical thresholds, staff permissions, opening capacity and genuine credential tests remain pending hospital decisions. No production deployment or payment activation is implied.
