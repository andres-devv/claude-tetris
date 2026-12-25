---
name: clima
description: Consulta el clima actual y el pronóstico de Madrid, España (por defecto) o de otra ciudad. Úsalo cuando pregunte por el clima, el tiempo meteorológico, la temperatura, si va a llover o si necesita paraguas o abrigo.
argument-hint: "[ciudad] [días]"
---

# Clima

Petición del usuario (puede estar vacía): $ARGUMENTS

1. Ejecuta el script con la herramienta PowerShell:

   ```powershell
   & "${CLAUDE_SKILL_DIR}/scripts/clima.ps1"
   ```

   - Si el usuario indica una ciudad, añade `-Ciudad 'Nombre'`: solo el nombre, sin región ni país, y duplicando los apóstrofos (`'L''Hospitalet'`). Sin ciudad, usa siempre Madrid, España.
   - Si pide un número de días, añade `-Dias N` (de 1 a 16; por defecto 3, contando hoy).

2. Resume el JSON en español: primero la ubicación y el clima actual (estado, temperatura, sensación, humedad y viento) y después una tabla breve con el pronóstico. Si hizo una pregunta concreta, como "¿lloverá mañana?", respóndela primero.

3. Si `ubicacion` no es la región o el país que pidió el usuario, dilo y muestra `otras_coincidencias`; no presentes esos datos como los de la ciudad pedida.

Si el script falla, comunica el error. Nunca inventes datos del clima.
