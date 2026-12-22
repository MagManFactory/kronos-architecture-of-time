# KRONOS — Gear Ratio & Component Inventory

## 1. Primary Timekeeping & Astronomical Gear Trains

| Subsystem | Gear Train Formula | Mechanical Period | Reference Period | Relative Error |
|---|---|---|---|---|
| **Seconds Hand** | $(80/10)\times(75/10)\times(48/32)\times(32/48)$ from Center | `60.000000 s` | `60.000000 s` | `0.00 ppm` |
| **Minute Hand** | Center Wheel (`04.08`, 80T) | `3,600.000 s` | `3,600.000 s` | `0.00 ppm` |
| **Hour Hand** | $(45/15)\times(48/12) = 12:1$ | `12.000000 h` | `12.000000 h` | `0.00 ppm` |
| **24-Hour Solar** | $(40/20)\times(30/30) = 2:1$ from Hour | `24.000000 h` | `24.000000 h` | `0.00 ppm` |
| **Sidereal Day** | $(59/57)\times(31/32)$ from 24h | `1.00274123 rev/d` | `1.00273791 rev/d` | `+3.31 ppm` |
| **Weekday** | $(56/16)\times(28/14)$ from 24h | `7.000000 d` | `7.000000 d` | `0.00 ppm` |
| **Lunar (Default — Precision)** | $(98/15)\times(113/25)$ from 24h | `29.530667 d` | `29.530589 d` | `2.64 ppm` (1d / 1,039 yr) |
| **Lunar (Watchmaker — 135T)** | $(56/16)\times(135/16)$ from 24h | `29.531250 d` | `29.530589 d` | `22.4 ppm` (1d / 122 yr) |
| **Lunar (Watchmaker — 59T)** | $(59/16)\times(80/10)$ from 24h | `29.500000 d` | `29.530589 d` | `1036 ppm` (1d / 2.64 yr) |
| **Decade Carrier** | $(48/12)\times(40/16)$ from 24h | `10.000000 d` | `10.000000 d` | `0.00 ppm` |
| **Mercury** | $(61/19)\times(137/50)\times 10\text{d}$ | `87.968421 d` | `87.969257 d` | `9.50 ppm` |
| **Venus** | $(92/14)\times(106/31)\times 10\text{d}$ | `224.700461 d` | `224.700799 d` | `1.50 ppm` |
| **Earth (Sidereal Year)** | $(74/12)\times(77/13)\times 10\text{d}$ | `365.256410 d` | `365.256363 d` | `0.13 ppm` |
| **Mars** | $(86/13)\times(135/13)\times 10\text{d}$ | `686.982249 d` | `686.979586 d` | `3.88 ppm` |
| **Jupiter** | $(71/26)\times(139/32)\times\text{Earth}$ | `4,332.5908 d` | `4,332.5890 d` | `0.28 ppm` |
| **Saturn** | $(107/17)\times(117/25)\times\text{Earth}$ | `10,759.165 d` | `10,759.220 d` | `5.27 ppm` |
| **Uranus** | $(110/13)\times(139/14)\times\text{Earth}$ | `30,685.552 d` | `30,685.400 d` | `4.83 ppm` |
| **Neptune** | $(42/31)\times(128/31)\times\text{Saturn}$ | `60,188.625 d` | `60,189.000 d` | `6.35 ppm` |

## 2. Six Principal Assemblies (Component Inventory)

- **Assembly A — Celestial Dial (`01.01`–`01.11`)**: Grand Feu Enamel Dial Plate, Rotating Zodiac & Ecliptic Ring, Daylight Horizon Arc, Sidereal Pointer, UTC 24h Hand, 24h Solar Hand, Breguet Hour/Minute Hands, Sweep Seconds Hand, Equation of Time Indicator, Weekday/Power Reserve Hands, Perpetual Calendar Hands.
- **Assembly B — Planetary Orrery (`02.00`–`02.09`, `03.01`–`03.41`)**: Gearbox Plinth, 10-Day Vertical Transfer Train, 90° Bevel Input, 32 planetary compound reduction gears on 8 nested concentric shafts, Sun Finial, Mercury through Neptune on machined radial arms, Earth's Moon epicycle arm, Saturn's Cassini-division rings.
- **Assembly C — Mechanical Movement (`04.02`–`04.55`)**: Mainspring Barrel with visible spiral spring, Winding Ratchet, Retaining Click & Spring, Crown Wheel, Going Train (Center, Third, Escape, Fourth/Seconds), Deadbeat Anchor Escapement with synthetic ruby pallets, Compensated Gridiron Pendulum, 3 Skeletonized Rhodium Mainplates, 6 Brass Pillars, 12+ Heat-Blued Slotted Screws, Escapement & Barrel Bridges, Ruby Chaton Bearings.
- **Assembly D — Lunar Mechanism (`05.01`–`05.05`)**: Swappable 4-wheel compound lunar train + 3D Cratered Sculptural Moon Sphere with real-time solar terminator shader.
- **Assembly E — Perpetual Calendar (`05.10`–`05.18`)**: Daily Calendar Pinion, 7-Day Weekday Train, 48-Month Perpetual Program Cam, Ruby-tipped Grand Lever, and clearly identified Auxiliary 400-Year Gregorian Century Correction Complication.
- **Assembly F — Structural Enclosure (`06.01`–`06.08`)**: Satin-black Anodized Pedestal with Adjustable Brass Leveling Feet & Engraved Manufacturer Plaque (`KRONOS / CORE LOOP STUDIO / ASTRONOMICAL INSTRUMENT No. 001`), 900 mm Darkened-Steel Drum, Front Bezel, Low-Reflection Front & Rear Optical Sapphire Glass, and Knurled Winding Crown.
