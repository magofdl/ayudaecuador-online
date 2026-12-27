# Vías cerradas y pedidos del corte del 23 de diciembre

Estos son los registros de `server/elNino2026Seed.ts` recopilados por Polimétrica en este corte que no son albergues ni acopios. Cada uno muestra como fuente a quien lo publicó: las vías `v-29` y `v-30`, y los pedidos y avisos `n-12` a `n-21`. `v-22` suma un reporte anterior en `earlier`.

## Qué entra

- **Corte de 72 horas.** Entra lo que se publicó desde el 21 de diciembre a las 00:00. La fecha está escrita en `tests/vias-y-pedidos.test.ts` y no depende del reloj. Lo anterior solo puede ir al historial (`earlier`) de un registro que ya existía.
- **Rescates y evacuaciones** solo entran si son de las últimas 24 horas. Ninguno cumplía al corte.
- **Vías.** `cerrada_total` cuando la fuente dice que no hay paso. Un daño sin cierre, como el socavón de Nuevo Tarqui (`n-12`), va como aviso y no como vía cerrada.
- **Pedidos.** Si piden cosas que se pueden donar, salen en «Lo que se necesita», como en `n-17`. Si no, salen como alerta.

## Dónde está cada uno

- `city` es el nombre oficial del cantón, el mismo de `public/geo`, y `dpa_canton` y `dpa_parroquia` son sus códigos del DPA.
- Solo llevan punto las dos vías, en su comunidad (`recinto`), ubicada en OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL). La prueba comprueba que cada punto cae en su parroquia.
- Lo que sale como alerta no lleva punto: en el mapa, las alertas se ven por su zona.
- Lo que solo nombra la ciudad (`ciudad`) no guarda punto: sale en la lista, no en el mapa.

## Sin datos personales

No hay teléfonos, correos, cuentas, nombres de personas ni datos de salud de alguien en particular.

## Cuándo vence

Los datos son un corte. La app muestra cada registro con su antigüedad y, pasado su plazo, con «Puede haber cambiado». El equipo lo actualiza o lo cierra desde la curación.

## Loja y la refinería, 26 de diciembre

- **`v-82`:** la E25 está cerrada entre Puente Puyango y la Y de Balsones, en el sector Chirimoyo. La nota da la ruta alterna. Lo publicó El Universo (18:54).
- **`v-83`:** derrame en la Refinería de Esmeraldas. Petroecuador informó que un deslizamiento hundió dos piscinas de residuos, que recuperó unos 36.000 galones y que vigila el río Teaone (Teleamazonas, 22:34). Lo primero que se supo, por el Ministerio de Ambiente y Energía, queda en `earlier` (Primicias, 18:59). El mismo ministerio informó que contuvo el derrame en el río Teaone, tras más de 15 horas de trabajo ([Ecuavisa](https://www.facebook.com/205046278080/posts/1774377544052963), 17:10). El consejo de no usar agua con manchas es nuestro.
- Ninguno lleva punto.

## Manabí, 23 de diciembre

- **`n-06`:** decía «refugios de animales al límite» y faltaba confirmar cuál. Ahora nombra a la Fundación El Perro Feliz y lo que pide. La nota habla de «980 perros rescatados», pero la fundación ya cuidaba a unos 900 antes de la emergencia: por eso dice «cuida a más de 900». Falta un punto de entrega confirmado.
- **`n-22`:** falta agua potable en el barrio 15 de Septiembre. El pedido es de una vecina; no se dice quién es ni se enlaza su historia. La fuente enlazada es una nota de prensa que dice lo mismo.
- **`v-39`:** socavón en el malecón Jaime Chávez Gutiérrez, con paso. Lo reporta un medio local.
- Ninguno lleva punto: las fuentes nombran un barrio, una avenida y una ciudad, no un lugar exacto. Los comprueba `tests/manabi-23-dic.test.ts`.

## Puentes de Progreso (26 de diciembre)

`v-81` reúne los tres pasos dañados en la parroquia Juan Gómez Rendón, conocida como Progreso, en Guayaquil.

- **Fuente.** El Universo: el colapso de dos puentes (25 de diciembre, 15:19) y los trabajos en tres pasos (26, 15:36).
- **Sigue cerrada.** Las autoridades esperaban abrir al menos uno, pero no dijeron que ya estuviera abierto. Cuando lo confirmen, se cambia el estado.
- **Sin punto.** Las notas no nombran los recintos. El mapa pinta la parroquia.
