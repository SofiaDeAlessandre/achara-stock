# Achara · Control de stock

App web (React + Vite + React Router + Supabase) para llevar el stock de Achara:
ingresos de mercadería con código de producto, ventas por buscador y reportes de
inversión, ventas y ganancia.

## Pantallas

| Ruta | Qué hace |
|---|---|
| `/` | Resumen: ventas de hoy y del mes, ganancia, stock y productos para reponer |
| `/vender` | Buscador por código o nombre → marcar venta (con cantidad y precio). Se puede anular |
| `/ingreso` | Cargar mercadería: tipo, marca, variante, cantidad, costo y precio de venta. Genera el código |
| `/productos` | Listado con filtros (tipo, stock bajo, sin stock) y orden por columna |
| `/productos/:codigo` | Ficha del producto: stock, invertido, vendido, ganancia, historial y edición |
| `/reportes` | Invertido / ventas / ganancia por período, por producto, por tipo y marca o por tipo. Exporta CSV |

## Códigos de producto

`2 letras del tipo` + `2 letras de la marca` + `variante` (+ número si ya existe):

- Sahumerios · Aromanza · Frutos Rojos → `SAARFR`
- Sahumerios · Aromanza · Vainilla → `SAARV`
- Sahumerios · Sagrada Madre · Palo Santo → `SASMPS`
- Lámpara de sal · Himalaya · Mediana → `LAHIM`
- Si se repite (ej. Fresa Roja) → `SAARFR2`

El código sugerido se puede cambiar a mano antes de guardar o después desde la ficha.

## Costos y ganancia

- **Costo por unidad**: lo que se paga a la distribuidora en cada ingreso.
- **Precio de venta**: precio por unidad del producto (se puede cambiar en cada venta).
- **Ganancia** = ventas − costo de lo vendido. El costo de cada venta es el costo
  promedio del producto en ese momento.

## Puesta en marcha

### 1. Supabase
1. Crear cuenta en https://supabase.com y un proyecto nuevo (región São Paulo).
2. **SQL Editor** → pegar `supabase/schema.sql` → *Run*.
3. **Authentication → Users → Add user**: crear el usuario de la dueña (mail + contraseña, marcar *Auto confirm*).
4. **Authentication → Sign In / Providers**: desactivar *Allow new users to sign up*.
5. **Project Settings → API Keys** (o *Data API*): copiar la *Project URL* y la clave pública (*anon public* o *publishable key*, nunca la *service_role* / *secret*).

### 2. Netlify
1. *Add new site → Import an existing project* → elegir el repositorio.
2. Build command `npm run build`, publish directory `dist` (ya están en `netlify.toml`).
3. **Site configuration → Environment variables**:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon public key
4. *Deploy*. Si las variables se cargan después del primer deploy, hacer *Trigger deploy*.

### Local
```bash
npm install
cp .env.example .env   # completar las dos variables (o dejarlas vacías para modo demo)
npm run dev
```

Sin variables de entorno la app arranca en **modo demo**, con productos de ejemplo
guardados en el navegador.
