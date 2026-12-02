# Interfaz gráfica de Impresoras en Red

La interfaz implementa el tercer boceto aprobado: fondo claro, azul intenso, detalles turquesa y una ilustración de impresora. Está conectada al simulador de Python existente. Las solicitudes y los estados mostrados provienen de una ejecución real; no son datos de ejemplo dibujados en la pantalla.

## Cómo abrirla

1. Abre una terminal en la raíz del repositorio.
2. Ejecuta `python3 servidor_web.py` (en Windows también funciona `python servidor_web.py`).
3. En tu computador abre http://localhost:8000. En Codespaces, entra a **Puertos** y abre el puerto **8000** en el navegador. Mantén la terminal abierta.
4. Si el puerto está ocupado, usa `python3 servidor_web.py --puerto 8001` y abre el puerto 8001.
5. Cierra el servidor con Ctrl+C cuando termines.

No abras `web/index.html` directamente: necesita que el servidor Python atienda las simulaciones. No se requiere instalar Flask, Node ni otros paquetes para ejecutar la aplicación. El servidor incluido es para la demostración local o en Codespaces, no un servicio público de producción.

## Interacciones

- **Casa / Simular:** configura entre 2 y 20 personas y entre 1 y 10 impresoras. Puedes escribir las cantidades o usar los botones + y −.
- **Solo cantidad:** usa el recurso entero. Muestra cupos libres; no atribuye una impresora concreta a un cliente porque ese dato no existe en el entero.
- **Detalle por impresora:** usa el diccionario. Permite ver qué solicitud conserva cada dispositivo.
- **Evitar reservas duplicadas:** activa o desactiva el mutex del recurso.
- **Iniciar prueba:** ejecuta el caso elegido y presenta sus resultados reales.
- **Comparar las 4 versiones / Matraz:** ejecuta entero y diccionario, con y sin mutex, con los mismos parámetros y un recurso nuevo por caso. **Ver hilos** abre el detalle del caso y actualiza los controles para que coincidan con ese resultado.
- **Libro / Guía:** explica el uso del simulador y los conceptos técnicos con lenguaje sencillo.

## Prueba para exponer

Deja 2 personas, 1 impresora, diccionario y protección activada. Pulsa **Iniciar prueba**: una solicitud se acepta y otra se rechaza. Desactiva la protección y repite: las dos pueden reportar éxito y una sobrescribe la otra. Pulsa **Comparar las 4 versiones** para contrastar el mismo problema con el entero.

La barrera de demostración de la versión sin mutex hace que todos los hilos lean antes de escribir. No corrige la carrera: la provoca de manera reproducible. Con mutex, solo un hilo consulta, valida y actualiza el recurso a la vez. No se ha modificado la lógica del simulador ni las representaciones previas.

## Qué muestra cada resultado

Se presentan la configuración utilizada, un aviso de coherencia o carrera, las aceptaciones y rechazos, el registro de todos los hilos y el estado final. El registro incluye identificación S1, S2, etc., operación, estado anterior, resultado y estado posterior.

Se muestra después de que terminan los hilos y respeta el orden de finalización. No es una animación en vivo. Cada estado anterior es la lectura utilizada por ese hilo; cada estado posterior es su captura al terminar la operación. Sin mutex, el estado posterior de un hilo puede ser sobrescrito más tarde. El estado final se consulta después de esperar a todos los hilos.

Una reserva rechazada por falta de disponibilidad es normal. Una condición de carrera es la inconsistencia intencional de los casos sin protección. Un error de conexión indica que el servidor no responde; un error de entrada solicita corregir la configuración. Estos mensajes se distinguen en pantalla.

La simulación sigue limitada a reservas: no imprime documentos, no libera impresoras ni implementa una cola de trabajos reales.

## Archivos y comprobación

- `servidor_web.py`: servidor HTTP y validación de peticiones JSON.
- `web/index.html`, `web/app.css`, `web/app.js`: presentación, navegación y comunicación con Python.
- `test_web.py`: comprueba los cuatro casos, parámetros incorrectos, independencia de ejecuciones, API y archivos servidos.

Las clases de recursos, Simulador e HiloCliente se reutilizan sin cambios. HiloCliente sigue siendo la única clase del proyecto que hereda de Thread.

Para comprobar la consola y la web: `python3 -m unittest -v test_interfaz test_web`.
