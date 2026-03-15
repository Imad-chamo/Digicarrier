# CVault - Specification Document

## Project Overview
- **Name**: CVault
- **Type**: Single-page web application (SPA)
- **Core Functionality**: Professional job application and document management system
- **Target Users**: Job seekers managing applications across France and Germany

## Design Direction
**Aesthetic**: Refined dark vault - premium, sophisticated, trustworthy
- Background: Deep charcoal (#0D0D0F) with subtle noise texture
- Primary accent: Warm amber/gold (#D4A853)
- Secondary: Cool slate (#64748B)
- Surface cards: Elevated dark (#16161A)
- Success/Status colors: Muted emerald for "entretien", warm amber for "contacté", cool gray for "à contacter"

**Typography**:
- Headings: "Cormorant Garamond" (elegant serif, distinctive)
- Body: "Outfit" (modern geometric sans, excellent readability)

**Layout**: 
- Fixed sidebar navigation (280px)
- Main content area with max-width 1200px
- Card-based data display with subtle shadows

---

## UI/UX Specification

### Color Palette
```css
--bg-primary: #0D0D0F;
--bg-surface: #16161A;
--bg-elevated: #1C1C21;
--border: #2A2A30;
--text-primary: #F4F4F5;
--text-secondary: #A1A1AA;
--text-muted: #71717A;
--accent-gold: #D4A853;
--accent-gold-dim: #B8956A;
--status-contact: #D4A853;
--status-contacted: #6366F1;
--status-entretien: #10B981;
--status-pending: #71717A;
--danger: #EF4444;
```

### Typography
- Headings: "Cormorant Garamond", serif - weights 500, 600
- Body: "Outfit", sans-serif - weights 300, 400, 500
- Monospace: "JetBrains Mono" for dates/IDs

### Spacing System
- Base unit: 4px
- Sections: 32px padding
- Cards: 24px padding
- Elements: 16px gap
- Border radius: 12px (cards), 8px (buttons), 6px (inputs)

### Components

#### Sidebar
- Logo/brand at top with vault icon
- Navigation items with icons (FontAwesome 6 Free)
- Active state: gold accent left border, subtle bg highlight
- Stats summary at bottom

#### Dashboard Cards
- Stat cards showing counts (total, en cours, entretiens)
- Recent activity feed
- Quick action buttons

#### Data Tables
- Striped rows with hover effect
- Sortable columns (visual indicator)
- Action buttons (edit, delete, view)
- Status badges with colored dots

#### Forms
- Floating labels
- Dark inputs with subtle border
- Gold focus ring
- File upload with drag-drop zone

#### Modal
- Centered overlay with blur backdrop
- Slide-up animation
- Close button top-right

---

## Functionality Specification

### Data Structures (localStorage keys)

**CVs**: `cvault_cvs`
```json
[
  {
    "id": "uuid",
    "title": "CV Développeur Full Stack",
    "country": "france",
    "fileName": "cv-france.pdf",
    "fileData": "base64...",
    "dateAdded": "2026-03-12"
  }
]
```

**Companies**: `cvault_companies`
```json
[
  {
    "id": "uuid",
    "name": "TechCorp",
    "country": "france",
    "contactName": "Jean Dupont",
    "contactEmail": "jean@techcorp.fr",
    "status": "entretien",
    "dateRelance": "2026-03-20",
    "notes": "Rappel prévu",
    "dateAdded": "2026-03-10"
  }
]
```

**Contacts**: `cvault_contacts`
```json
[
  {
    "id": "uuid",
    "name": "Marie Martin",
    "company": "TechCorp",
    "email": "marie@techcorp.fr",
    "phone": "+33 6 12 34 56 78",
    "role": "DRH",
    "dateAdded": "2026-03-10"
  }
]
```

**Documents**: `cvault_documents`
```json
[
  {
    "id": "uuid",
    "type": "lettre_motivation",
    "fileName": "lm-techcorp.pdf",
    "fileData": "base64...",
    "dateAdded": "2026-03-12"
  }
]
```

### Features

1. **Dashboard**
   - Total companies count
   - Companies by status breakdown
   - Quick stats (CVs count, Documents count)
   - Recent activity (last 5 items added/modified)

2. **CV Management**
   - List all CVs with preview
   - Add new CV (France/Germany selector)
   - Download CV
   - Delete CV
   - Preview (open in new tab)

3. **Companies**
   - Table with all companies
   - Filter by status (dropdown)
   - Filter by country (France/Germany/All)
   - Add new company modal
   - Edit inline or modal
   - Delete with confirmation
   - Status update quick buttons

4. **Contacts**
   - Table of all contacts
   - Link to company
   - Add/Edit/Delete
   - Copy email/phone to clipboard

5. **Documents**
   - Categorized by type
   - Add new document
   - Download/Preview
   - Delete

6. **Data Management**
   - Export all data (JSON file download)
   - Import data (file upload, merge or replace)
   - Clear all data (with confirmation)

### Navigation Sections
1. Dashboard (home)
2. CVs
3. Entreprises
4. Contacts
5. Documents
6. Paramètres (data export/import)

---

## Acceptance Criteria

1. ✓ Single HTML file works without server
2. ✓ All data persists in localStorage
3. ✓ Responsive on mobile (sidebar becomes bottom nav or hamburger)
4. ✓ Dark theme with gold accents
5. ✓ File uploads store as base64
6. ✓ Export creates valid JSON file
7. ✓ Import restores data correctly
8. ✓ Status filtering works
9. ✓ All CRUD operations work
10. ✓ Professional, polished appearance
