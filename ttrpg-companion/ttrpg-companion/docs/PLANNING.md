# TTRPG Companion Platform — Software Planning & Development Document

## 1. Executive Summary

The TTRPG Companion Platform is a hosted web application designed to assist tabletop role-playing groups by providing flexible digital character sheets, customizable actions (spells, abilities, attacks), and a powerful dice rolling system.

The system is intentionally rules-agnostic, allowing it to support many tabletop systems while providing a Dungeons & Dragons–style template as the initial default experience.

Players will be able to log in, manage characters, define abilities, and perform rolls during sessions. Game Masters (GMs) will have additional tools such as initiative tracking, monster creation, and encounter support.

The platform is intended to:

- Reduce table bookkeeping
- Accelerate dice rolling
- Support homebrew mechanics
- Allow fully customizable characters
- Provide lightweight GM tools

The system is not intended to replace a virtual tabletop, but instead serve as a character and encounter companion tool.

---

## 2. Product Vision

Create a flexible digital tool that enables tabletop players and GMs to manage characters, monsters, and dice rolls without restricting gameplay creativity.

The platform should feel:

- Fast at the table
- Flexible for homebrew systems
- Simple for casual players
- Powerful for game masters

The design philosophy is:

> **Template the experience, but never hardcode the rules.**

---

## 3. Goals and Objectives

### Primary Goals

1. Provide customizable digital character sheets.
2. Enable clickable spells, attacks, and abilities that roll dice.
3. Support a flexible dice formula system.
4. Allow GMs to create monsters and manage initiative.
5. Support custom stats and resources.
6. Provide hosted login and campaign management.

### Secondary Goals

- Mobile friendly UI
- Quick session usage
- Campaign roll history
- Homebrew support
- Easy monster creation

### Non-Goals

The platform will not attempt to:

- Enforce rules for every RPG system
- Replace map-based virtual tabletops
- Automate entire combat systems

---

## 4. Stakeholders

- **Players** — create characters and roll abilities during sessions.
- **Game Masters** — manage campaigns, monsters, initiative, and assist players.
- **Platform Administrator** — maintains the hosted environment and manages platform settings.

---

## 5. System Overview

The system consists of several major components:

- User authentication
- Campaign management
- Character management
- Dice rolling engine
- Action system (spells / abilities / attacks)
- Monster system
- Encounter tracker
- Initiative system
- Roll logging

Architecture will follow a modern web application model:

```
Frontend UI → API Backend → Database
```

---

## 6. User Roles

### Player

- Create and edit characters
- Add stats and resources
- Define actions (spells, attacks, abilities)
- Roll dice
- View roll results

### Game Master

- View all characters
- Assist editing characters
- Create monsters
- Spawn enemies into encounters
- Track initiative
- View all roll logs

### Admin

- Manage server configuration
- Moderate campaigns
- Manage global templates

---

## 7. Functional Requirements

### 7.1 User Authentication

The system must support:

- User registration
- Secure login
- Password reset
- Campaign invitation links

Security must include:

- Password hashing
- Authentication tokens
- Session protection

### 7.2 Campaign System

Campaigns represent a playable game world. Each campaign includes:

- GM owner
- Players
- Characters
- Monsters
- Encounters
- Roll logs

Capabilities:

- Create campaign
- Invite players
- Assign GM role
- Manage campaign settings

### 7.3 Character Management

Characters must be fully customizable. Each character includes:

- Name
- Portrait
- Class/archetype
- Background
- Owner
- Campaign association

**Custom Attributes** — attributes must be configurable fields. Examples: Strength, Dexterity, Mana, Sanity, Corruption.

**Resources** — examples: Mana, Rage, Spell Slots, Charges. Fields:

- Resource name
- Current value
- Maximum value

---

## 8. Action System

The action system represents attacks, spells, abilities, and monster actions.

Each action contains:

- Name
- Description
- Roll formula
- Damage formula
- Damage type
- Resource cost
- Range
- Tags

Example:

| Field | Value |
|---|---|
| Action | Fireball |
| Roll Formula | `8d6` |
| Damage Type | Fire |

---

## 9. Dice Engine

Supported dice: `d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`, `d1000`

### Supported Expressions

```
1d20 + STR
2d6 + DEX
8d6
1d1000
```

### Advanced Mechanics

| Mechanic | Syntax |
|---|---|
| Advantage | `adv(1d20)` |
| Disadvantage | `dis(1d20)` |
| Exploding dice | `explode(1d6)` |

### Output Requirements

Each roll must display:

- Character name
- Action used
- Formula
- Dice results
- Total
- Damage types

---

## 10. Monster System

GMs can create monster stat blocks. Monster data includes:

- Name
- Image
- Stats
- Health
- Actions
- Notes

Monsters can be saved as templates, cloned, and added to encounters.

---

## 11. Encounter System

Encounters represent active combat or scenes. Encounters include:

- Initiative tracker
- Participants
- Monsters
- Players
- Round tracking

Capabilities:

- Add characters
- Add monsters
- Reorder initiative
- Advance turns

---

## 12. Initiative Tracker

The initiative system assists the GM but does not automate combat.

Features:

- Roll initiative
- Manual order editing
- Turn highlighting
- Round counter
- Remove defeated enemies

---

## 13. Roll Log System

Every dice roll should be recorded. Each log entry includes:

- Actor
- Formula
- Dice results
- Final result
- Timestamp

Logs allow roll history, GM review, and debugging.

---

## 14. Technical Architecture

### Frontend

Recommended: **React + Next.js (TypeScript)**

- Dynamic character sheets
- Action buttons
- Mobile friendly layout

### Backend

**ASP.NET Core Web API**

- Authentication
- Dice engine
- Campaign management
- Character persistence

### Database

**PostgreSQL** — chosen for reliability, JSON support for flexible fields, and scalability.

### File Storage

Cloud storage for character portraits and monster images.

### Hosting

Container deployment using Docker.

---

## 15. Core System Modules

- Authentication Module
- Character Module
- Dice Engine Module
- Monster Module
- Encounter Module
- Initiative Module
- Roll Log Module

---

## 16. Database Entities

- User
- Campaign
- CampaignMember
- Character
- CharacterAttributes
- CharacterResources
- Actions
- Monsters
- Encounters
- EncounterParticipants
- RollLogs
- InitiativeEntries

---

## 17. Development Roadmap

### Phase 1 – MVP

- User accounts
- Campaigns
- Character sheets
- Dice rolling
- Action system
- Roll history

### Phase 2 – GM Tools

- Monster builder
- Enemy images
- Encounter manager
- Initiative tracker

### Phase 3 – Flexibility

- Advanced dice formulas
- Exploding dice
- Custom templates
- Better mobile UX

### Phase 4 – Advanced Features

- Real-time rolls
- Sheet import/export
- Campaign templates
- Reusable monster libraries

---

## 18. Risks

- Over-engineering the rules system
- Formula engine complexity
- Poor mobile usability
- Permission misconfiguration

---

## 19. Success Criteria

The platform is considered successful when a real tabletop group can:

1. Create characters
2. Join a campaign
3. Click abilities to roll dice
4. Track initiative
5. Use monsters during encounters

without requiring paper sheets or manual roll tracking.

---

## 20. Future Opportunities

Possible expansions include:

- Map and token support
- Condition tracking
- Shared handouts
- Campaign dashboards
- AI encounter helpers

These are not required for the first release but may be considered later.

---

## Conclusion

The TTRPG Companion Platform aims to deliver a powerful but flexible tabletop tool focused on speed, customization, and ease of play. By keeping rules loosely defined and focusing on actions and dice formulas, the system can support a wide variety of RPG systems while remaining immediately useful for D&D-style campaigns.
