# Medición de uso

Google Analytics 4, solo en la parte pública y solo si la persona acepta. Está apagado mientras `GA_ID` (`src/lib/analyticsId.ts`) esté vacío: no pregunta, no carga nada de Google y la CSP sigue cerrada.

## Encenderlo

1. En Google Analytics crea una propiedad y un flujo web para `https://app.ayudaecuador.online`.
2. En ese flujo, **apaga «Medición mejorada»**. Si queda encendida, Google mide por su cuenta los cambios de dirección y los formularios.
3. En la propiedad: retención de datos de 2 meses, señales de Google apagadas, sin enlazar con Google Ads.
4. Registra como dimensiones personalizadas de evento: `flujo`, `paso`, `campos`, `motivo`, `resultado`, `tema`, `tipo`, `provincia` y `sitio`. Como métrica: `segundos`.
5. Pon el ID `G-…` en `GA_ID` y sube `version` y `redactado` en `src/public/legal.ts`: la política cambia sola con el ID.

## Qué se mide

| Evento | Cuándo | Datos |
|---|---|---|
| `page_view` | Cambia la página | Nombre de la página |
| `flujo_inicio` | Primer toque en un formulario | `flujo` |
| `flujo_paso` | Primera vez que toca cada parte | `flujo`, `paso` |
| `flujo_error` | Envía y falta algo | `flujo`, `campos` (nombres) |
| `flujo_fallo` | No se pudo enviar | `flujo`, `motivo` |
| `flujo_fin` | Enviado, en espera o borrador | `flujo`, `resultado`, `segundos` |
| `flujo_abandono` | Se va sin terminar | `flujo`, `paso` (el último), `segundos` |
| `llamar_911`, `llamar_centro`, `como_llegar`, `abrir_whatsapp`, `abrir_ficha`, `descargar_datos` | Al tocar | Nada más |
| `abrir_fuente` | Abre una noticia | `sitio` (dominio) |
| `cambiar_tema`, `filtrar_lugar` | Usa el mapa y las listas | `tema`; `tipo` y `provincia` |

Google agrega por su cuenta el tipo de equipo, el idioma, la ciudad aproximada y de dónde llegó. Para saber qué grupo o red trae gente, comparte enlaces con etiqueta: `https://app.ayudaecuador.online/?utm_source=whatsapp&utm_campaign=albergues`.

## Qué no se mide nunca

- Lo que alguien escribe, sus fotos, teléfono, ubicación, folios o claves.
- **Qué ayuda pide.** «Medicina» unido a un visitante es un dato de salud. Los totales por tipo ya están en el panel.
- La dirección real. `#relevo-…` lleva un pedido cifrado, así que se envía una dirección escrita por la app.
- `#seguimiento`, `#relevo`, `#personas` y el panel.

`tests/analitica.test.ts` cuida estas reglas. Un evento nuevo se agrega primero a `Events` en `src/public/measure.ts`.

## Cómo leerlo

Solo cuenta a quienes aceptan: sirve para comparar pasos y páginas, no para saber cuánta gente entró. El total de pedidos está en el panel.
