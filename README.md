# Resistance Simulator — Lousa Cyberpunk de Resistência

> **Interactive thermoelectric simulator for resistive heating coils and wire elements.**  
> [English](#english) · [Português (Brasil)](#português-brasil)

---

## English

### Overview

**Resistance Simulator** (*Lousa Cyberpunk de Resistência*) is a client-side React web application for modeling the electrical, geometric, and thermal behavior of resistive heating coils. Given a wire alloy, gauge (AWG), parallel strand count, deck topology, mandrel inner diameter, target resistance, operating voltage, airflow factor, and ambient temperature, it computes exact and rounded wrap counts, actual deck resistance, power dissipation, heat flux, steady-state equilibrium temperature, and thermal ramp-up time constants.

### Implemented Features

- **Precision Step Multiplier:** Adjustable step multiplier (`x0.001`, `x0.01`, `x0.1`, `x1`, `x10`, `x100`) applied to all numeric `−` / `+` controls and inputs.
- **Coil Builder Tab:**
  - **10 Material Presets (`MATERIALS`):** `Kanthal A1`, `Kanthal D`, `Nichrome N80`, `Nichrome N60`, `SS 316L`, `SS 304`, `Nickel Ni200`, `Titanium Ti`, `Tungsten W`, and `Custom` (manual diameter in `mm` and linear resistance in `Ω/m`).
  - **Temperature Control (TC) vs. Variable Wattage (VW) Indicator:** Flags materials suitable for TC mode (`SS 316L`, `SS 304`, `Nickel Ni200`, `Titanium Ti`) vs. VW-only alloys.
  - **Wire Gauge & Profiles:** Standard AWG lookup table from **18 AWG** (`1.024 mm`) to **38 AWG** (`0.101 mm`), combined with parallel strand profiles (`1`, `2`, `3`, or `4` parallel round wires).
  - **Deck Topologies:** `Single (1 coil)`, `Dual (2 coils)`, `Triple (3 coils)`, and `Quad (4 coils)` wired in parallel ($R_{\text{deck}} = R_{\text{coil}} / N_{\text{coils}}$).
  - **Wrap & Electrical Outputs:** Exact wraps, rounded integer wraps (`full wraps`), half-wrap up/down references, total wire length per coil (active length + `tailLead`), actual single-coil and deck resistance, operating current and power at configured voltage, plus `4.2 V` mechanical mod reference values.
- **Thermal Simulation Tab:**
  - **Dynamic SVG Coil Glow (`CoilGlow`):** Color-coded glow and temperature readout reacting to simulated $\Delta T$.
  - **Thermal Meter (`ThermalMeter`):** Vertical temperature bar normalized between ambient temperature and the material's `maxTemp`.
  - **Heat Flux Gauge (`HeatFluxBar`):** Logarithmic heat-flux bar in $\text{W/m}^2$ and $\text{W/mm}^2$ with 5 intensity tiers (`suave`, `moderado`, `intenso`, `muito intenso`, `extremo`).
  - **Thermal Metrics & Safety Alert:** Displays equilibrium temperature, $\Delta T$, time constant $\tau$ ($63\%\ \Delta T$), $90\%\ \Delta T$ rise time, active wire volume/mass/heat capacity, and an over-temperature warning banner when equilibrium temperature exceeds the material limit.
- **Technical Report Tab:**
  - Real-time plain-text technical summary covering material properties, geometry, coil metrics, thermal mass, electrical values, and thermal equilibrium data, with one-click clipboard copy (`navigator.clipboard.writeText`).

### Physical Models & Parameters

All calculations are implemented in [`runSimulation`](src/App.jsx#L75-L187):

1. **Cross-Sectional Area & Linear Resistance:**
   $$A = \pi \left(\frac{d}{2}\right)^2, \qquad R_{\text{cable}}/m = \frac{\rho / A}{N_{\text{strands}}}$$
2. **Wrap Geometry & Coil Surface Area:**
   - Turn perimeter: $P_{\text{turn}} = \pi (D_{\text{inner}} + d_{\text{wire}})$
   - Lateral torus surface area (active wraps): $S = \pi \, d_{\text{wire}} \, (D_{\text{inner}} + d_{\text{wire}}) \, N_{\text{wraps}}$
3. **Electrical & Heat Flux:**
   $$I = \frac{V}{R_{\text{deck}}}, \qquad P = \frac{V^2}{R_{\text{deck}}}, \qquad q'' = \frac{P}{S}$$
4. **Thermal Mass:**
   $$m = \rho_{\text{density}} \cdot V_{\text{active}}, \qquad C_{\text{th}} = m \cdot c_p$$
5. **Steady-State Equilibrium Temperature (Newton-Raphson):**
   Solves the energy balance (up to 60 iterations, $0.001\ \text{K}$ tolerance) combining convective cooling ($h = \max(0.5, \text{airflow}) \times 10\ \text{W/(m}^2\cdot\text{K)}$) and Stefan-Boltzmann thermal radiation ($\sigma = 5.67 \times 10^{-8}\ \text{W/(m}^2\cdot\text{K}^4)$):
   $$h \, S \, (T - T_{\text{amb}}) + \varepsilon \, \sigma \, S \, (T^4 - T_{\text{amb}}^4) = P$$
6. **Thermal Ramp-Up Time Constant:**
   $$\tau = \frac{C_{\text{th}}}{h \, S + 4 \, \varepsilon \, \sigma \, S \, T_{\text{amb}}^3}, \qquad t_{63\%} = \tau, \qquad t_{90\%} \approx 2.303 \, \tau$$

<details>
<summary>Material Database (src/App.jsx)</summary>

| Material | Resistivity ($\mu\Omega\cdot\text{m}$) | TCR ($/^\circ\text{C}$) | Density ($\text{g/cm}^3$) | Heat Capacity ($\text{J/(g}\cdot\text{K)}$) | Emissivity ($\varepsilon$) | Max Temp ($^\circ\text{C}$) | TC Mode |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Kanthal A1 | 1.45 | 0.00014 | 7.10 | 0.46 | 0.72 | 1400 | No (VW) |
| Kanthal D | 1.35 | 0.00015 | 7.10 | 0.46 | 0.72 | 1300 | No (VW) |
| Nichrome N80 | 1.10 | 0.00004 | 8.30 | 0.44 | 0.65 | 1200 | No (VW) |
| Nichrome N60 | 1.11 | 0.00015 | 8.40 | 0.44 | 0.65 | 1150 | No (VW) |
| SS 316L | 0.75 | 0.00092 | 8.00 | 0.50 | 0.59 | 925 | Yes |
| SS 304 | 0.72 | 0.00105 | 7.93 | 0.50 | 0.59 | 870 | Yes |
| Nickel Ni200 | 0.096 | 0.006 | 8.90 | 0.46 | 0.45 | 350 | Yes |
| Titanium Ti | 0.56 | 0.0038 | 4.50 | 0.52 | 0.35 | 600 | Yes |
| Tungsten W | 0.056 | 0.0045 | 19.3 | 0.13 | 0.40 | 2000 | No (VW) |
| Custom | User $\Omega/\text{m}$ | 0 | 8.00 | 0.46 | 0.65 | 1000 | No (VW) |

</details>

### Tech Stack

- **UI Framework:** React `19.2.6`
- **Build Tool:** Vite `8.0.12` (`@vitejs/plugin-react`)
- **Styling:** Tailwind CSS `4.3.0` (`@tailwindcss/postcss`, `autoprefixer`)
- **Animations & Icons:** Framer Motion `12.40.0`, Lucide React `1.17.0`
- **Linting:** ESLint `10.3.0` (`eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`)

### Project Structure

```text
resistance-simulator/
├── public/
│   ├── Logo_resistencia2026.png
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── assets/
│   │   ├── hero.png
│   │   ├── react.svg
│   │   └── vite.svg
│   ├── App.jsx            # Simulation engine, material/AWG tables, and UI components
│   └── main.jsx           # React entry point
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```

### Running Locally

**Prerequisites:** Node.js (LTS recommended) and `npm`.

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview

# 5. Run ESLint
npm run lint
```

---

## Português (Brasil)

### Visão Geral

O **Resistance Simulator** (*Lousa Cyberpunk de Resistência*) é uma aplicação web React executada inteiramente no navegador para modelar o comportamento elétrico, geométrico e térmico de bobinas e elementos resistivos de aquecimento. A partir da liga metálica, bitola (AWG), quantidade de fios em paralelo, configuração do deck, diâmetro interno do mandril, resistência alvo, tensão de operação, fator de fluxo de ar e temperatura ambiente, o simulador calcula voltas exatas e inteiras, resistência real do deck, potência dissipada, *heat flux*, temperatura de equilíbrio térmico e constantes de tempo de aquecimento (*ramp-up*).

### Recursos Implementados

- **Multiplicador de Precisão:** Seletor de passo (`x0.001`, `x0.01`, `x0.1`, `x1`, `x10`, `x100`) aplicado aos botões `−` / `+` e aos campos numéricos.
- **Aba Coil Builder:**
  - **10 Opções de Materiais (`MATERIALS`):** `Kanthal A1`, `Kanthal D`, `Nichrome N80`, `Nichrome N60`, `SS 316L`, `SS 304`, `Nickel Ni200`, `Titânio Ti`, `Tungstênio W` e `Personalizado` (com diâmetro em `mm` e resistência linear em `Ω/m` informados pelo usuário).
  - **Indicador TC vs. VW:** Sinaliza materiais compatíveis com Controle de Temperatura (`SS 316L`, `SS 304`, `Nickel Ni200`, `Titânio Ti`) e ligas para uso apenas em potência variável (`VW only`).
  - **Bitola AWG e Perfis de Fio:** Tabela AWG de **18 AWG** (`1,024 mm`) a **38 AWG** (`0,101 mm`) combinada com perfis `Round` simples (`1`), paralelo (`2`), triplo (`3`) e quad (`4` fios).
  - **Configuração do Deck:** `Single (1 coil)`, `Dual (2 coils)`, `Triple (3 coils)` e `Quad (4 coils)` em paralelo ($R_{\text{deck}} = R_{\text{coil}} / N_{\text{coils}}$).
  - **Resultados Geométricos e Elétricos:** Voltas exatas, arredondamento inteiro (`full wraps`), referências de meia volta acima/abaixo, comprimento total do fio por coil (ativo + `tailLead`), resistência por coil e do deck, corrente e potência na tensão configurada e referência em `4,2 V` (*mech mod*).
- **Aba Simulação Térmica:**
  - **Visualização de Incandescência em SVG (`CoilGlow`):** Representação da bobina com brilho dinâmico conforme o $\Delta T$ simulado.
  - **Termômetro Vertical (`ThermalMeter`):** Escala normalizada entre a temperatura ambiente e a temperatura máxima do material (`maxTemp`).
  - **Barra de Heat Flux (`HeatFluxBar`):** Escala logarítmica em $\text{W/m}^2$ e $\text{W/mm}^2$ classificada em 5 níveis (`suave`, `moderado`, `intenso`, `muito intenso`, `extremo`).
  - **Métricas Térmicas e Alerta de Segurança:** Temperatura de equilíbrio, $\Delta T$, constante de tempo $\tau$ ($63\%\ \Delta T$), tempo até $90\%\ \Delta T$, volume/massa/capacidade térmica do fio ativo e alerta visual quando a temperatura de equilíbrio ultrapassa o limite do material.
- **Aba Relatório:**
  - Relatório técnico em texto puro atualizado em tempo real com todos os dados de material, geometria, bobina, massa térmica, parâmetros elétricos e térmicos, com botão para cópia direta para a área de transferência (`navigator.clipboard.writeText`).

### Modelos Físicos e Parâmetros Simulados

Toda a lógica de simulação está concentrada em [`runSimulation`](src/App.jsx#L75-L187):

1. **Área da Seção Transversal e Resistência Linear:**
   $$A = \pi \left(\frac{d}{2}\right)^2, \qquad R_{\text{cabo}}/m = \frac{\rho / A}{N_{\text{strands}}}$$
2. **Geometria das Voltas e Área Superficial:**
   - Perímetro médio da volta: $P_{\text{volta}} = \pi (D_{\text{interno}} + d_{\text{fio}})$
   - Área lateral aproximada do toro (voltas ativas): $S = \pi \, d_{\text{fio}} \, (D_{\text{interno}} + d_{\text{fio}}) \, N_{\text{voltas}}$
3. **Parâmetros Elétricos e Heat Flux:**
   $$I = \frac{V}{R_{\text{deck}}}, \qquad P = \frac{V^2}{R_{\text{deck}}}, \qquad q'' = \frac{P}{S}$$
4. **Massa e Capacidade Térmica:**
   $$m = \rho_{\text{densidade}} \cdot V_{\text{ativo}}, \qquad C_{\text{térmica}} = m \cdot c_p$$
5. **Temperatura de Equilíbrio (Newton-Raphson):**
   Resolve numericamente o balanço térmico (até 60 iterações, tolerância de $0,001\ \text{K}$) entre convecção ($h = \max(0{,}5,\ \text{fluxo}) \times 10\ \text{W/(m}^2\cdot\text{K)}$) e radiação térmica pela lei de Stefan-Boltzmann ($\sigma = 5{,}67 \times 10^{-8}\ \text{W/(m}^2\cdot\text{K}^4)$):
   $$h \, S \, (T - T_{\text{amb}}) + \varepsilon \, \sigma \, S \, (T^4 - T_{\text{amb}}^4) = P$$
6. **Dinâmica de Aquecimento (Ramp-Up):**
   $$\tau = \frac{C_{\text{térmica}}}{h \, S + 4 \, \varepsilon \, \sigma \, S \, T_{\text{amb}}^3}, \qquad t_{63\%} = \tau, \qquad t_{90\%} \approx 2{,}303 \, \tau$$

<details>
<summary>Tabela de Materiais (src/App.jsx)</summary>

| Material | Resistividade ($\mu\Omega\cdot\text{m}$) | TCR ($/^\circ\text{C}$) | Densidade ($\text{g/cm}^3$) | Calor Específico ($\text{J/(g}\cdot\text{K)}$) | Emissividade ($\varepsilon$) | Temp. Máx. ($^\circ\text{C}$) | Modo TC |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Kanthal A1 | 1,45 | 0,00014 | 7,10 | 0,46 | 0,72 | 1400 | Não (VW) |
| Kanthal D | 1,35 | 0,00015 | 7,10 | 0,46 | 0,72 | 1300 | Não (VW) |
| Nichrome N80 | 1,10 | 0,00004 | 8,30 | 0,44 | 0,65 | 1200 | Não (VW) |
| Nichrome N60 | 1,11 | 0,00015 | 8,40 | 0,44 | 0,65 | 1150 | Não (VW) |
| SS 316L | 0,75 | 0,00092 | 8,00 | 0,50 | 0,59 | 925 | Sim |
| SS 304 | 0,72 | 0,00105 | 7,93 | 0,50 | 0,59 | 870 | Sim |
| Nickel Ni200 | 0,096 | 0,006 | 8,90 | 0,46 | 0,45 | 350 | Sim |
| Titânio Ti | 0,56 | 0,0038 | 4,50 | 0,52 | 0,35 | 600 | Sim |
| Tungstênio W | 0,056 | 0,0045 | 19,3 | 0,13 | 0,40 | 2000 | Não (VW) |
| Personalizado | $\Omega/\text{m}$ manual | 0 | 8,00 | 0,46 | 0,65 | 1000 | Não (VW) |

</details>

### Stack Tecnológica

- **Interface:** React `19.2.6`
- **Empacotamento / Dev Server:** Vite `8.0.12` (`@vitejs/plugin-react`)
- **Estilização:** Tailwind CSS `4.3.0` (`@tailwindcss/postcss`, `autoprefixer`)
- **Animações e Ícones:** Framer Motion `12.40.0`, Lucide React `1.17.0`
- **Linting:** ESLint `10.3.0` (`eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`)

### Estrutura de Arquivos

```text
resistance-simulator/
├── public/
│   ├── Logo_resistencia2026.png
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── assets/
│   │   ├── hero.png
│   │   ├── react.svg
│   │   └── vite.svg
│   ├── App.jsx            # Motor de simulação, tabelas de materiais/AWG e componentes de UI
│   └── main.jsx           # Ponto de entrada React
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.js
```

### Como Executar Localmente

**Pré-requisitos:** Node.js (versão LTS recomendada) e `npm`.

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar servidor de desenvolvimento
npm run dev

# 3. Gerar build de produção
npm run build

# 4. Visualizar o build de produção localmente
npm run preview

# 5. Executar verificação ESLint
npm run lint
```
