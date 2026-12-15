# Visual API Docs

Herramienta estática para documentar visualmente interfaces y relacionarlas con endpoints HTTP y Data Services.

## Tecnologías

- HTML5
- CSS3
- JavaScript vanilla (ES6+)
- `localStorage` para borrador local
- JSON para importar y exportar proyectos

No requiere Node.js, npm, frameworks, bundlers, compilación ni backend.

## Ejecutar localmente

Puedes abrir `index.html` directamente en el navegador. Para evitar restricciones del navegador al trabajar con archivos locales, también puedes servir la carpeta con cualquier servidor estático. Por ejemplo, con la extensión **Live Server** de VS Code.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub.
2. Sube `index.html`, `css/`, `js/` y `README.md` a la raíz del repositorio.
3. En GitHub abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Selecciona la rama `main` y la carpeta `/ (root)`.
6. Guarda. GitHub Pages publicará el sitio.

No hay comandos de build ni configuración adicional.

## Funcionalidades incluidas

- Configuración del nombre y descripción del proyecto.
- Creación, edición y eliminación de módulos.
- Creación, edición y eliminación de interfaces por módulo.
- Carga de capturas PNG, JPG y WebP.
- Pines libres con coordenadas porcentuales.
- Etiquetas de texto libre, tipo de etiqueta y color.
- Movimiento de pines mediante arrastre.
- Descripción funcional por pin.
- Relación de un pin con uno o varios endpoints.
- Catálogo de endpoints: método, ruta, nombre, descripción, autenticación y Data Services relacionados.
- Catálogo de Data Services: nombre, operación y descripción.
- Relación de un Data Service con múltiples endpoints.
- Persistencia automática local en el navegador.
- Exportación e importación de todo el proyecto en JSON.
- Modo visor de solo lectura con búsqueda y filtro por módulo.

## Modelo general

```text
Project
└── Module[]
    ├── Interface[]
    │   ├── image (Data URL)
    │   └── Pin[]
    │       └── endpointIds[]
    ├── Endpoint[]
    │   └── dataServiceIds[]
    └── DataService[]
```

Las relaciones se guardan mediante identificadores, no por nombres. Un pin puede apuntar a varios endpoints; un endpoint puede usar varios Data Services, y un Data Service puede reutilizarse desde distintos endpoints.

## Persistencia y colaboración

- `localStorage` conserva los cambios en el navegador y dispositivo donde se hicieron.
- Exporta el JSON para compartir una versión del proyecto.
- La otra persona puede importar ese JSON en su navegador y continuar editando.
- No existe edición simultánea ni sincronización automática: para compartir cambios, intercambien el JSON actualizado y acuerden cuál es la versión vigente.

## Consideraciones

- Las imágenes se guardan como Data URL base64 dentro del JSON. Para capturas muy pesadas, el archivo exportado puede crecer considerablemente.
- Conviene usar capturas optimizadas y exportar respaldos JSON periódicamente.
- GitHub Pages sirve la aplicación, pero no almacena automáticamente los cambios hechos por cada visitante.

## Mejoras de visor e importación CSV

- El visor dibuja los pines sobre la captura usando las mismas coordenadas porcentuales del editor. Al pulsar uno, abre una ventana emergente con su descripción, endpoints y Data Services, sin navegar fuera de la pantalla.
- En **Editar interfaz** se pueden seleccionar otras interfaces del mismo módulo como destinos. El visor presenta el mapa de flujo con flechas entre las interfaces conectadas.
- Desde el catálogo del módulo se puede importar un `.csv`. Se reconocen las columnas `Módulo`, `Método`, `Endpoint`, `Funcionalidad`, `Data Services`, `Auth` y `Hito` (también se toleran variantes sin acentos). Los Data Services separados por `+` se crean y vinculan automáticamente. Si ya existe el mismo método y ruta en ese módulo, se actualiza en lugar de duplicarse.
- El CSV admite delimitadores coma, punto y coma o tabulador, y campos entrecomillados.

### Diagrama de navegación en zigzag (modo visor)

El flujo de interfaces se representa como un diagrama responsive en recorrido serpenteante. En pantallas amplias utiliza hasta tres columnas; en tabletas reduce a dos y en móviles a una. El orden visual avanza de izquierda a derecha y alterna el sentido en cada fila, por lo que los cambios de fila quedan alineados para continuar el recorrido hacia abajo. Las flechas se dibujan a partir de las conexiones configuradas en cada interfaz (`nextInterfaceIds`), no de una relación supuesta entre pantallas. El diagrama recalcula su distribución y conectores cuando cambia el ancho disponible.

### Flujo de navegación estandarizado

- El visor ofrece tres formatos: automático, móvil (lienzo de 390 px) y escritorio (lienzo de 1050 px).
- En móvil, las interfaces se acomodan en una sola columna y se conectan con flechas verticales hacia abajo.
- En escritorio, se distribuyen en tres columnas con recorrido en serpiente: izquierda a derecha, baja por el extremo y continúa de derecha a izquierda.
- La secuencia principal sigue el orden de las interfaces dentro del módulo. Las relaciones explícitas adicionales se muestran con conectores discontinuos.
- El lienzo conserva dimensiones estándar y se puede desplazar horizontalmente si el formato de escritorio se consulta desde una pantalla angosta.


### Orden del flujo de navegación en el visor

El visor ordena las interfaces a partir de las relaciones explícitas `nextInterfaceIds`, sin agruparlas por módulo. Recorre primero los flujos que tienen un punto de inicio, después los componentes conectados que no tienen raíz (por ejemplo, ciclos) y finalmente las interfaces huérfanas, que no tienen relaciones entrantes ni salientes. En ramificaciones se utiliza el orden personalizado de las interfaces como criterio secundario. Las relaciones entre módulos se resuelven por ID y se conservan al cambiar el orden visual.
