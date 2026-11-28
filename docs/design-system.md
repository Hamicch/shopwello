# Design System Replication Guide

This document describes the design system method and core component patterns used in this codebase so another agent or team can replicate the structure in a new project with different branding.

---

## 1. Design System Method (Overview)

- **Token-first CSS**: All visual decisions come from a single `token.css` (or equivalent) file. Components never hardcode colors, spacing, or typography; they reference CSS custom properties.
- **Semantic token layers**: Raw palette (e.g. `--color-sand-1` … `--color-sand-12`) → semantic roles (e.g. `--color-neutral-50` … `--color-neutral-1000`) → **context tokens** used in components (e.g. `--color-bg-fill-primary`, `--color-content-neutral-strong`, `--color-border-focus-primary`). Rebranding = change only palette and/or semantic mappings.
- **Component-level tokens**: Components that need variant/size-specific values define **local** CSS variables on the root class (e.g. `--button-bg-color`, `--button-height`) and set them via `:where([data-variant="..."])` and `:where([data-size="..."])`. The actual styles then use `var(--button-bg-color)` etc. This keeps one place to change behavior per variant/size.
- **Data attributes for state/variant**: Use `data-variant`, `data-size`, `data-error`, `data-disabled`, `data-loading`, etc. for styling. Avoid prop-based class names when the same can be expressed with data attributes so CSS stays decoupled from component API.
- **CSS Modules**: One `.module.css` per component; scoped class names. No global component classes; tokens are global.
- **Logical properties**: Use `padding-inline`, `margin-inline`, `inset-inline` (and block) for RTL support.
- **Reset**: Minimal reset (box-sizing, zero margin/padding, optional vertical-align for img/svg). No heavy CSS reset.

---

## 2. Token File Structure (What to Replicate)

Create a single token file (e.g. `token.css`) with this structure. Names can be prefixed for your brand (e.g. `--acme-*` instead of `--xhr-*`).

### 2.1 Primitives (order of definition)

| Category        | Purpose | Example names |
|----------------|--------|----------------|
| **Gap**        | Spacing between items in flex/grid | `--gap-3xs` (2px) … `--gap-5xl` (128px) |
| **Padding**    | Inner spacing | `--pad-2xs` … `--pad-5xl` |
| **Dimensions** | Fixed sizes (icons, thumbnails, etc.) | `--dm-8` … `--dm-480` |
| **Corner radius** | Border radius scale | `--corner-radius-3xs` (4px) … `--corner-radius-rounded` (1000px) |
| **Component padding/size** | Per-component defaults | `--comp-padding-input-*`, `--comp-size-button-*`, `--comp-size-input-default/small` |

### 2.2 Color: Palette → Semantic → Context

1. **Palette**: One scale per hue (e.g. neutral/sand, primary/brand, positive/green, negative/red, info/blue, warning/yellow). Each scale: 1–12 (light→dark) plus optional alpha variants.
2. **Semantic scales**: Map palette to role, e.g. `--color-neutral-50` … `--color-neutral-1000` (alias to sand), same for positive, negative, info, warning, primary.
3. **Context tokens** (what components use):
    - **Background**: `--color-bg-canvas`, `--color-bg-surface`, `--color-bg-fill-primary`, `--color-bg-fill-primary-hover`, `--color-bg-fill-primary-press`, `--color-bg-fill-neutral-subtle`, `--color-bg-fill-disabled`, `--color-bg-popover`, etc.
    - **Border**: `--color-border-neutral-light/medium/strong` (+ hover/press/selected), `--color-border-focus-primary`, `--color-border-disabled`, `--color-border-negative`.
    - **Content (text/icon)**: `--color-content-on-primary`, `--color-content-neutral-strong`, `--color-content-placeholder`, `--color-content-disabled`, `--color-content-negative`, etc.
4. **Theme layer** (optional): Map “theme” to semantic so one place can swap primary/accent (e.g. `--color-theme-primary` → `--color-bg-fill-primary`). Enables “primary = neutral” or “primary = brand” from one layer.

### 2.3 Typography

- **Font size**: `--typo-font-size-body`, `--typo-font-size-body-small`, `--typo-font-size-caption`, `--typo-font-size-h1`…`h4`, `--typo-font-size-button-label-medium`, etc.
- **Line height**: `--typo-line-height-body`, `--typo-line-height-button-label-medium`, etc.
- **Letter spacing**: `--typo-letter-spacing-body`, etc.
- **Font weight**: `--font-weight-normal`, `--font-weight-medium`, `--font-weight-semibold`, `--font-weight-bold`.

### 2.4 Effects

- **Elevation / shadow**: e.g. `--shadow-elevation-lv1` … `--shadow-elevation-lv4`, `--pop-over-elevation`, `--pop-over-bg-blur`.

### 2.5 Scale variants (optional)

Use a root attribute (e.g. `data-type-scale-config="14"`) to override typography and component sizes for a denser UI. All overrides in one block.

---

## 3. Core Component Patterns

### 3.1 Button

- **API**: `variant`, `size`, `shape`, `fullWidth`, `loading`, `disabled`, `leftItem`, `rightItem`, `children`. Spread native `<button>` props.
- **Markup**: Single `<button>` with:
  - `data-variant`, `data-size`, `data-shape`, `data-block` (full width), `data-loading`, `data-activable`, `data-with-left-item`, `data-with-right-item`.
- **Structure**: Optional loader (absolute), then `.inner` (flex) containing optional `.item` (left) → `.label` (children) → optional `.item` (right).
- **CSS pattern**: On `.root`, define local variables for the default state, then override per variant/size:

```css
.root {
  --button-color-disabled: var(--color-content-inverse);
  --button-bg-color-disabled: var(--color-bg-fill-disabled);

  &:where([data-variant="primary"]) {
    --button-color: var(--color-theme-content-on-primary);
    --button-bg-color: var(--color-theme-primary);
    --button-bg-color-hover: var(--color-theme-primary-hover);
    --button-bg-color-press: var(--color-theme-primary-press);
    --button-border: none;
    --button-outline: 3px solid var(--color-border-focus-neutral-medium);
  }

  &:where([data-variant="tertiary"]) {
    --button-color: var(--color-content-neutral-strong);
    --button-bg-color: var(--color-bg-surface);
    --button-border: 1px solid var(--color-border-neutral-medium);
    /* ... hover/press/disabled borders */
  }

  &:where([data-size="md"]) {
    --button-height: var(--comp-size-button-medium);
    --button-padding-x: 20px;
    --button-fz: var(--typo-font-size-button-label-medium);
  }

  /* Base styles use the variables */
  height: var(--button-height);
  padding-inline: var(--button-padding-x);
  font-size: var(--button-fz);
  background-color: var(--button-bg-color);
  color: var(--button-color);
  border: var(--button-border);
  border-radius: 12px;

  &:where(:disabled:not([data-loading])) {
    background-color: var(--button-bg-color-disabled);
    color: var(--button-color-disabled);
  }
  @media (hover: hover) {
    &:where(:hover):where(:not([data-loading], :disabled)) {
      background-color: var(--button-bg-color-hover);
    }
  }
  &:where([data-activable]:active) {
    background-color: var(--button-bg-color-press);
  }
  &:focus-visible {
    outline: var(--button-outline);
  }
}
```

- Use `@media (hover: hover)` for hover; for touch, use `:active` on `[data-activable]`.

---

### 3.2 Input

- **API**: `size`, `error`, `errorMessage`, `leftSection`, `rightSection`, `selectedOptions`, `maxTagCount`, `isWrapSelectedOptions`, plus standard input props (`value`, `onChange`, `disabled`, `readOnly`, etc.).
- **Markup**: Wrapper `.root` with `data-readonly` when applicable; inside: optional left section → `<input>` → optional right section. Sections are absolutely positioned; input padding is computed (e.g. from refs) so text doesn’t overlap icons.
- **Input element**: `data-error`, `data-size`; use tokens for background, color, border, placeholder, font (size, weight, line-height, letter-spacing).
- **CSS pattern**:
  - `.root`: `position: relative`, `border-radius`, overflow. Optional `:where([data-readonly])` dashed outline.
  - `.input`: Full width, `appearance: none`, reset tap highlight; color/background/border from tokens; height/min-height from `--comp-size-input-default` or `--comp-size-input-small`; padding from `--comp-padding-input-*`; focus uses border or outline token; `&[data-error]` border color negative; `&::placeholder` with placeholder token; disable webkit spinners/search decorations.
  - `.section`: Absolute, `inset-block: 0`, `padding-inline` for left/right; use `data-position="left"|"right"` and `data-disabled` for pointer-events.
- **Error**: Optional row below with icon + caption using `--color-content-negative`.

---

### 3.3 Select (dropdown)

- **Pattern**: Select is a **composition**: trigger (often an `Input` or custom control) + dropdown. Options list lives in a popover/dropdown.
- **Trigger**: Either default `<Input>` (read-only style, opens on click) or `renderPickerControl`. Value/placeholder and left/right sections passed to Input.
- **Dropdown**: Container with border-radius, border, background (`--color-bg-popover`), shadow (`--pop-over-elevation`), optional backdrop-filter. Options list: flex column, gap from tokens, padding; scrollable, scrollbar hidden if desired.
- **Option**: Single class for option row; padding, gap, typography from tokens; hover uses `--color-bg-fill-neutral-flat-hover`; selected uses `--color-bg-fill-primary-flat-selected`; disabled uses `--color-content-disabled`. Use `data-combobox-selected` or `data-combobox-disabled` if using a combobox lib.
- **Option groups**: Group has label; group container has bottom border (e.g. `--color-border-neutral-light`) except last. Group label styling (e.g. no `::after` for Mantine-style underline).

---

### 3.4 Checkbox / Switch

- **Checkbox**: Single root class; inner `input[type="checkbox"]` styled with border/background tokens. States: default, hover, checked, indeterminate, disabled. Use semantic tokens: `--color-border-neutral-medium`, `--color-bg-fill-neutral-flat-hover`, `--color-theme-primary-selected`, `--color-bg-fill-disabled`, `--color-border-disabled`. Label: content color and typography from tokens; `data-disabled` for disabled label color.
- **Switch**: Track and thumb. Track: outline (border) and background; states: default, checked, disabled, checked+disabled. Thumb: color for default and checked. Use same semantic tokens (theme-primary/theme-accent, fill-disabled, border-disabled) so one token set drives both.

---

## 4. File and Import Conventions

- **Entry**: Import order: third-party base styles → `reset.css` → `token.css` → any overrides → `index.css`. Export components and types from a single entry (e.g. `index.ts`).
- **Component folder**: One folder per component (PascalCase or kebab-case per project). Inside: `ComponentName.tsx`, `ComponentName.module.css`, optional `ComponentName.story.tsx` and types.
- **Types**: Centralize shared component props (e.g. `ButtonProps`, `ButtonSize`, `ButtonVariant`, `InputProps`, `InputSize`) in a `types` file and re-export from the library entry.
- **Tokens in components**: Only reference tokens; no hex/rgba or raw px for colors/spacing/typography that belong in the design system. Use component-specific tokens (e.g. `--comp-size-input-default`) for dimensions.

---

## 5. Checklist for Replication in a New Project

1. Add **reset.css** (box-sizing, zero margin/padding).
2. Add **token.css** with: primitives (gap, pad, dimensions, radius, comp sizes) → palette → semantic colors → context (bg, border, content) → theme layer → typography → effects. Optional scale variant block.
3. Implement **Button**: data-driven variants/sizes, local CSS variables on root, one module.
4. Implement **Input**: wrapper + sections + input with data-size/data-error; tokens for all visuals; optional error message.
5. Implement **Select**: trigger (Input or custom) + dropdown + options + option groups; tokens for list and option states.
6. Implement **Checkbox** and **Switch** using the same semantic tokens.
7. Use **logical properties** (padding-inline, margin-inline, etc.) everywhere.
8. Keep **one token namespace** (e.g. `--acme-*`) and one place to rebrand (palette + theme mapping).

---

## 6. Snippet Summary: Token Naming Conventions

- **Primal**: `--{prefix}-gap-*`, `--{prefix}-pad-*`, `--{prefix}-dm-*`, `--{prefix}-corner-radius-*`, `--{prefix}-comp-size-*`, `--{prefix}-comp-padding-*`.
- **Palette**: `--{prefix}-color-{hue}-{1-12}` and `--{prefix}-color-{hue}-alpha-*`.
- **Semantic**: `--{prefix}-color-neutral-*`, `--{prefix}-color-primary-*`, `--{prefix}-color-positive-*`, `--{prefix}-color-negative-*`, etc.
- **Context**: `--{prefix}-color-bg-*`, `--{prefix}-color-border-*`, `--{prefix}-color-content-*`, `--{prefix}-color-theme-*`.
- **Typography**: `--{prefix}-typo-font-size-*`, `--{prefix}-typo-line-height-*`, `--{prefix}-typo-letter-spacing-*`, `--{prefix}-font-weight-*`.

Using this structure and these patterns, an agent can spin up a parallel design system in a new repo and swap in a different token file (or palette/theme section) for full rebranding while keeping the same component structure and behavior.
