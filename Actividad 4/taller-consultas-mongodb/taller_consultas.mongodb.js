// ============================================================================
// TALLER PRACTICO DE BASES DE DATOS NoSQL (MongoDB Atlas)
// Especializacion en Ciencia de Datos
// ============================================================================
// Base de datos: ecommerce_taller
// Colecciones:
//   1. clientes:  _id, nombre, email, ciudad, segmento, fecha_registro, direccion {pais, depto}
//   2. ordenes:   _id, id_cliente, fecha_orden, canal_venta, metodo_pago, estado,
//                 tiempo_entrega_dias, items [{id_producto, cantidad, precio_unit}], total_orden, resena
//   3. productos: _id, sku, nombre, categoria, marca, precio_base ("$47.38"), stock,
//                 atributos {color, talla, peso_kg}
//
// URI de conexion (configurar en MongoDB for VS Code):
// mongodb+srv://estudiante_taller:claseIA@cluster0.wrt7oj0.mongodb.net/
// ============================================================================

use('ecommerce_taller');
db.runCommand({ ping: 1 });


// ============================================================================
// NIVEL 1: BAJO (Consultas Basicas, Filtros Simples y Proyecciones)
// ============================================================================

// Consulta 1: Inspeccion inicial de documentos
// Recupera un unico documento de cada coleccion (clientes, ordenes y productos)
// para verificar la estructura real de sus campos y tipos de datos.
// TODO: Escribe tu consulta aqui
db.clientes.findOne();
db.ordenes.findOne();
db.productos.findOne();


// Consulta 2: Filtrado exacto por categoria
// Lista el sku, nombre, marca y stock (excluyendo el _id) de todos los productos
// que pertenecen a la categoria 'Hogar'.
// TODO: Escribe tu consulta aqui
db.productos.find({ categoria: "Hogar" }, { _id: 0, sku: 1, nombre: 1, marca: 1, stock: 1 }).toArray();


// Consulta 3: Operadores relacionales en inventario
// Encuentra todos los productos cuyo stock sea menor o igual a 15 unidades,
// ordenados de menor a mayor stock.
// TODO: Escribe tu consulta aqui
db.productos.find({ stock: { $lte: 15 } }).sort({ stock: 1 }).toArray();


// Consulta 4: Filtro multiple con $in
// Obten todas las ordenes cuyo estado sea 'Cancelada' o 'Devuelta',
// mostrando unicamente _id, id_cliente, estado y total_orden.
// TODO: Escribe tu consulta aqui
db.ordenes.find({ estado: { $in: ["Cancelada", "Devuelta"] } }, { id_cliente: 1, estado: 1, total_orden: 1 }).toArray();


// Consulta 5: Deteccion de valores nulos
// Cuenta cuantos clientes tienen el campo ciudad igual a null o inexistente,
// y muestra los primeros 5 registros encontrados.
// TODO: Escribe tu consulta aqui
db.clientes.countDocuments({ ciudad: null });
db.clientes.find({ ciudad: null }).sort({ _id: 1 }).limit(5).toArray();


// Consulta 6: Consultas sobre documentos embebidos (Dot Notation)
// Lista el nombre, email y segmento de todos los clientes cuya direccion
// (direccion.pais) corresponda a 'Colombia' o 'Cuba'.
// TODO: Escribe tu consulta aqui
db.clientes.find({ "direccion.pais": { $in: ["Colombia", "Cuba"] } }, { _id: 0, nombre: 1, email: 1, segmento: 1 }).toArray();


// Consulta 7: Busqueda por atributos anidados
// Encuentra todos los productos de color 'Negro' (atributos.color) y talla 'XL'
// (atributos.talla), ordenados descendentemente por atributos.peso_kg.
// TODO: Escribe tu consulta aqui
db.productos.find({ "atributos.color": "Negro", "atributos.talla": "XL" }).sort({ "atributos.peso_kg": -1 }).toArray();


// Consulta 8: Rangos numericos y canal de venta
// Recupera las ordenes realizadas por el canal_venta 'Web' cuyo total_orden
// este estrictamente entre 500 y 1500 dolares.
// TODO: Escribe tu consulta aqui
db.ordenes.find({ canal_venta: "Web", total_orden: { $gt: 500, $lt: 1500 } }).toArray();


// Consulta 9: Expresiones regulares ($regex)
// Busca todos los clientes cuyo correo electronico (email) pertenezca al
// dominio '@example.net' (sin distinguir mayusculas o minusculas).
// TODO: Escribe tu consulta aqui
db.clientes.find({ email: { $regex: "@example[.]net$", $options: "i" } }).toArray();


// Consulta 10: Paginacion y Top-N basico
// Obten las 10 ordenes con mayor tiempo_entrega_dias, mostrando _id,
// canal_venta, estado y tiempo_entrega_dias.
// TODO: Escribe tu consulta aqui
db.ordenes.find({}, { canal_venta: 1, estado: 1, tiempo_entrega_dias: 1 }).sort({ tiempo_entrega_dias: -1, _id: 1 }).limit(10).toArray();


// ============================================================================
// NIVEL 2: MEDIO (Consultas en Arreglos, Fechas y Pipelines de Agregacion Basicos)
// ============================================================================

// Consulta 11: Filtrado de fechas con ISODate
// Encuentra todas las ordenes realizadas durante el primer trimestre del ano 2026
// (entre 2026-01-01 y 2026-03-31), mostrando el total de ordenes encontradas.
// TODO: Escribe tu consulta aqui
db.ordenes.countDocuments({
    fecha_orden: { $gte: ISODate("2026-01-01T00:00:00.000Z"), $lt: ISODate("2026-04-01T00:00:00.000Z") }
});


// Consulta 12: Consultas sobre arreglos con $size
// Identifica las ordenes que contienen exactamente 3 productos distintos en su
// arreglo items y cuyo metodo de pago sea 'Tarjeta'.
// TODO: Escribe tu consulta aqui
db.ordenes.find({
    metodo_pago: "Tarjeta",
    items: { $type: "array" },
    $expr: { $eq: [{ $size: { $setUnion: [{ $ifNull: ["$items.id_producto", []] }, []] } }, 3] }
}).toArray();


// Consulta 13: Uso de $elemMatch en items de orden
// Busca las ordenes donde al menos un item dentro de items tenga una cantidad
// mayor o igual a 5 unidades y un precio_unit superior a 100.
// TODO: Escribe tu consulta aqui
db.ordenes.find({
    items: { $elemMatch: { cantidad: { $gte: 5 } } },
    $expr: {
        $anyElementTrue: [
            {
                $map: {
                    input: "$items",
                    as: "item",
                    in: {
                        $and: [
                            { $gte: ["$$item.cantidad", 5] },
                            {
                                $gt: [
                                    {
                                        $convert: {
                                            input: {
                                                $trim: {
                                                    input: {
                                                        $replaceAll: {
                                                            input: { $toString: "$$item.precio_unit" },
                                                            find: { $literal: "$" },
                                                            replacement: ""
                                                        }
                                                    }
                                                }
                                            },
                                            to: "double",
                                            onError: null,
                                            onNull: null
                                        }
                                    },
                                    100
                                ]
                            }
                        ]
                    }
                }
            }
        ]
    }
}).toArray();


// Consulta 14: Agregacion basica - Ventas por canal y estado
// Utiliza aggregate() para calcular el numero total de ordenes, el ingreso total
// ($sum de total_orden) y el ticket promedio ($avg) agrupados por canal_venta y estado.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    {
        $group: {
            _id: { canal: "$canal_venta", estado: "$estado" },
            ordenes: { $sum: 1 },
            ingresos: { $sum: "$total_orden" },
            ticket_promedio: { $avg: "$total_orden" }
        }
    }
]).toArray();


// Consulta 15: Distribucion geografica de clientes
// Agrupa la coleccion clientes por direccion.pais y segmento para obtener el
// conteo de clientes en cada combinacion, ordenado de mayor a menor cantidad.
// TODO: Escribe tu consulta aqui
db.clientes.aggregate([
    { $group: { _id: { pais: "$direccion.pais", segmento: "$segmento" }, clientes: { $sum: 1 } } },
    { $sort: { clientes: -1, _id: 1 } }
]).toArray();


// Consulta 16: Descomposicion de arreglos con $unwind
// Descompone el arreglo items de las ordenes (excluyendo las 'Cancelada') para
// calcular las 10 referencias (id_producto) mas vendidas segun la suma total de cantidad.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $ne: "Cancelada" } } },
    { $unwind: "$items" },
    { $group: { _id: "$items.id_producto", unidades: { $sum: "$items.cantidad" } } },
    { $sort: { unidades: -1, _id: 1 } },
    { $limit: 10 }
]).toArray();


// Consulta 17: Tiempos de entrega por metodo de pago
// Calcula el tiempo de entrega minimo, promedio y maximo (tiempo_entrega_dias)
// por cada metodo_pago, considerando unicamente ordenes entregadas (no canceladas).
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: "Entregada", tiempo_entrega_dias: { $type: "number" } } },
    {
        $group: {
            _id: "$metodo_pago",
            minimo: { $min: "$tiempo_entrega_dias" },
            promedio: { $avg: "$tiempo_entrega_dias" },
            maximo: { $max: "$tiempo_entrega_dias" }
        }
    }
]).toArray();


// Consulta 18: Auditoria de calidad de datos en resenas
// Calcula que porcentaje de las ordenes totales tienen el campo resena en null
// frente a las que si tienen una resena registrada (usa $cond dentro de $group).
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    {
        $group: {
            _id: null,
            total: { $sum: 1 },
            sin_resena: { $sum: { $cond: [{ $eq: [{ $ifNull: ["$resena", null] }, null] }, 1, 0] } }
        }
    },
    {
        $project: {
            _id: 0,
            total: 1,
            porcentaje_sin_resena: { $multiply: [100, { $divide: ["$sin_resena", "$total"] }] },
            porcentaje_con_resena: { $multiply: [100, { $divide: [{ $subtract: ["$total", "$sin_resena"] }, "$total"] }] }
        }
    }
]).toArray();


// Consulta 19: Antiguedad de clientes por ano de registro
// Extrae el ano de fecha_registro ($year) en la coleccion clientes y cuenta
// cuantos clientes se registraron por ano, ordenando cronologicamente.
// TODO: Escribe tu consulta aqui
db.clientes.aggregate([
    { $match: { fecha_registro: { $type: "date" } } },
    { $group: { _id: { $year: "$fecha_registro" }, clientes: { $sum: 1 } } },
    { $sort: { _id: 1 } }
]).toArray();


// Consulta 20: Valorizacion de inventario por categoria
// Calcula el stock total disponible y el numero de SKUs distintos por categoria
// en productos, filtrando solo categorias con mas de 500 unidades en stock.
// TODO: Escribe tu consulta aqui
db.productos.aggregate([
    { $group: { _id: "$categoria", stock_total: { $sum: "$stock" }, skus: { $addToSet: "$sku" } } },
    { $match: { stock_total: { $gt: 500 } } },
    { $project: { stock_total: 1, cantidad_skus: { $size: "$skus" } } }
]).toArray();


// ============================================================================
// NIVEL 3: ALTO (Cruces con $lookup, Limpieza de Tipos y Analisis Multidimensional)
// ============================================================================

// Consulta 21: Limpieza de precio_base y calculo de valor real de inventario
// En productos, precio_base esta como texto con simbolo $ (ej. "$47.38").
// Limpia el simbolo $, conviertelo a numero ($toDouble) y calcula el valor
// monetario total del inventario (precio_numerico * stock) por categoria.
// TODO: Escribe tu consulta aqui
db.productos.aggregate([
    {
        $group: {
            _id: "$categoria",
            valor_inventario: {
                $sum: {
                    $multiply: [
                        {
                            $convert: {
                                input: {
                                    $trim: {
                                        input: {
                                            $replaceAll: {
                                                input: { $toString: "$precio_base" },
                                                find: { $literal: "$" },
                                                replacement: ""
                                            }
                                        }
                                    }
                                },
                                to: "double",
                                onError: null,
                                onNull: null
                            }
                        },
                        "$stock"
                    ]
                }
            }
        }
    }
]).toArray();


// Consulta 22: Cruce $lookup entre Ordenes y Clientes
// Une ordenes con clientes (id_cliente -> _id) para calcular el gasto total
// acumulado y la cantidad de ordenes por segmento de cliente, excluyendo 'Cancelada'.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $ne: "Cancelada" } } },
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $unwind: "$cliente" },
    { $group: { _id: "$cliente.segmento", gasto: { $sum: "$total_orden" }, ordenes: { $sum: 1 } } }
]).toArray();


// Consulta 23: Ingresos reales por Categoria de Producto
// Realiza un $unwind de ordenes.items, haz un $lookup hacia productos
// (items.id_producto -> _id) y calcula los ingresos brutos (cantidad * precio_unit)
// y unidades vendidas por categoria y marca.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $unwind: "$items" },
    {
        $lookup: { from: "productos", localField: "items.id_producto", foreignField: "_id", as: "producto" }
    },
    { $unwind: "$producto" },
    {
        $group: {
            _id: { categoria: "$producto.categoria", marca: "$producto.marca" },
            ingresos_brutos: {
                $sum: {
                    $multiply: [
                        "$items.cantidad",
                        {
                            $convert: {
                                input: {
                                    $trim: {
                                        input: {
                                            $replaceAll: {
                                                input: { $toString: "$items.precio_unit" },
                                                find: { $literal: "$" },
                                                replacement: ""
                                            }
                                        }
                                    }
                                },
                                to: "double",
                                onError: null,
                                onNull: null
                            }
                        }
                    ]
                }
            },
            unidades: { $sum: "$items.cantidad" }
        }
    }
]).toArray();


// Consulta 24: Top 10 Clientes VIP (Pareto de ingresos)
// Identifica los 10 clientes con mayor facturacion historica (ordenes validas),
// mostrando _id, nombre, email, direccion.pais, numero de ordenes, ticket promedio y gasto total.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] } } },
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $unwind: "$cliente" },
    {
        $group: {
            _id: "$id_cliente",
            nombre: { $first: "$cliente.nombre" },
            email: { $first: "$cliente.email" },
            direccion: { $first: { pais: "$cliente.direccion.pais" } },
            ordenes: { $sum: 1 },
            ticket_promedio: { $avg: "$total_orden" },
            gasto: { $sum: "$total_orden" }
        }
    },
    { $sort: { gasto: -1, _id: 1 } },
    { $limit: 10 }
]).toArray();


// Consulta 25: Deteccion de discrepancias de precios (precio_unit vs precio_base)
// Cruza ordenes (desempaquetando items) con productos, convierte precio_base a numero
// y detecta los items vendidos donde precio_unit difiere en mas de un 20% respecto al precio_base.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $unwind: "$items" },
    {
        $lookup: { from: "productos", localField: "items.id_producto", foreignField: "_id", as: "producto" }
    },
    { $unwind: "$producto" },
    {
        $set: {
            precio_base: {
                $convert: {
                    input: {
                        $trim: {
                            input: {
                                $replaceAll: {
                                    input: { $toString: "$producto.precio_base" },
                                    find: { $literal: "$" },
                                    replacement: ""
                                }
                            }
                        }
                    },
                    to: "double",
                    onError: null,
                    onNull: null
                }
            },
            precio_unit: {
                $convert: {
                    input: {
                        $trim: {
                            input: {
                                $replaceAll: {
                                    input: { $toString: "$items.precio_unit" },
                                    find: { $literal: "$" },
                                    replacement: ""
                                }
                            }
                        }
                    },
                    to: "double",
                    onError: null,
                    onNull: null
                }
            }
        }
    },
    { $match: { precio_base: { $gt: 0 }, precio_unit: { $ne: null } } },
    {
        $set: {
            diferencia_pct: {
                $multiply: [
                    100,
                    {
                        $divide: [{ $abs: { $subtract: ["$precio_unit", "$precio_base"] } }, "$precio_base"]
                    }
                ]
            }
        }
    },
    { $match: { diferencia_pct: { $gt: 20 } } },
    { $project: { producto: "$items.id_producto", precio_unit: 1, precio_base: 1, diferencia_pct: 1 } }
]).toArray();


// Consulta 26: Analisis de productos sin rotacion (Left Anti-Join)
// Utiliza $lookup desde productos hacia ordenes para identificar todos los productos
// (_id, sku, nombre, categoria, stock) que nunca han sido incluidos en ninguna orden.
// TODO: Escribe tu consulta aqui
db.productos.aggregate([
    {
        $lookup: {
            from: "ordenes",
            localField: "_id",
            foreignField: "items.id_producto",
            pipeline: [{ $limit: 1 }, { $project: { _id: 1 } }],
            as: "ordenes"
        }
    },
    { $match: { "ordenes.0": { $exists: false } } },
    { $project: { sku: 1, nombre: 1, categoria: 1, stock: 1 } }
]).toArray();


// Consulta 27: Tasa de cancelacion por pais y canal de venta
// Une ordenes con clientes y calcula, para cada direccion.pais y canal_venta,
// el total de ordenes, el total de ordenes 'Cancelada' y el porcentaje de cancelacion.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $unwind: "$cliente" },
    {
        $group: {
            _id: { pais: "$cliente.direccion.pais", canal: "$canal_venta" },
            ordenes: { $sum: 1 },
            canceladas: { $sum: { $cond: [{ $eq: ["$estado", "Cancelada"] }, 1, 0] } }
        }
    },
    {
        $set: { porcentaje_cancelacion: { $multiply: [100, { $divide: ["$canceladas", "$ordenes"] }] } }
    }
]).toArray();


// Consulta 28: Analisis de estacionalidad mensual (Series de Tiempo)
// Agrupa las ordenes validas por ano y mes ($dateToString con formato "%Y-%m" sobre fecha_orden),
// calculando ingresos totales, numero de ordenes y clientes unicos ($addToSet + $size) por mes.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] }, fecha_orden: { $type: "date" } } },
    {
        $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$fecha_orden" } },
            ingresos: { $sum: "$total_orden" },
            ordenes: { $sum: 1 },
            clientes: { $addToSet: "$id_cliente" }
        }
    },
    { $project: { ingresos: 1, ordenes: 1, clientes_unicos: { $size: "$clientes" } } },
    { $sort: { _id: 1 } }
]).toArray();


// Consulta 29: Perfilamiento fisico de envios por categoria
// Calcula el peso total enviado (items.cantidad * productos.atributos.peso_kg)
// y el tiempo promedio de entrega por categoria de producto.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: "Entregada" } },
    { $unwind: "$items" },
    {
        $lookup: { from: "productos", localField: "items.id_producto", foreignField: "_id", as: "producto" }
    },
    { $unwind: "$producto" },
    {
        $group: {
            _id: { orden: "$_id", categoria: "$producto.categoria" },
            peso: { $sum: { $multiply: ["$items.cantidad", "$producto.atributos.peso_kg"] } },
            entrega: { $first: "$tiempo_entrega_dias" }
        }
    },
    {
        $group: {
            _id: "$_id.categoria",
            peso_total_kg: { $sum: "$peso" },
            entrega_promedio: { $avg: "$entrega" }
        }
    }
]).toArray();


// Consulta 30: Consultas multifaceticas con $facet
// En una sola ejecucion sobre ordenes, utiliza $facet para obtener simultaneamente:
// (a) Top 5 metodos de pago por ingreso,
// (b) Distribucion de ordenes por estado, y
// (c) Estadisticas generales (minimo, promedio, maximo y $stdDevPop) de total_orden.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    {
        $facet: {
            pagos: [
                { $group: { _id: "$metodo_pago", ingreso: { $sum: "$total_orden" } } },
                { $sort: { ingreso: -1, _id: 1 } },
                { $limit: 5 }
            ],
            estados: [{ $group: { _id: "$estado", ordenes: { $sum: 1 } } }],
            montos: [
                {
                    $group: {
                        _id: null,
                        minimo: { $min: "$total_orden" },
                        promedio: { $avg: "$total_orden" },
                        maximo: { $max: "$total_orden" },
                        desviacion: { $stdDevPop: "$total_orden" }
                    }
                }
            ]
        }
    }
]).toArray();


// ============================================================================
// NIVEL 4: MUY ALTO (Analitica Avanzada, Funciones de Ventana, RFM y ML)
// ============================================================================

// Consulta 31: Funciones de ventana ($setWindowFields) - Ingresos acumulados y ranking
// Calcula los ingresos mensuales totales y utiliza $setWindowFields para obtener:
// (a) el acumulado historico movil (running total) de ingresos y
// (b) el promedio movil de ventas de los ultimos 3 meses.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] }, fecha_orden: { $type: "date" } } },
    {
        $group: {
            _id: { $dateTrunc: { date: "$fecha_orden", unit: "month" } },
            ingreso: { $sum: "$total_orden" }
        }
    },
    { $project: { _id: 0, mes: "$_id", ingreso: 1 } },
    { $densify: { field: "mes", range: { step: 1, unit: "month", bounds: "full" } } },
    { $set: { ingreso: { $ifNull: ["$ingreso", 0] } } },
    {
        $setWindowFields: {
            sortBy: { mes: 1 },
            output: {
                acumulado: { $sum: "$ingreso", window: { documents: ["unbounded", "current"] } },
                promedio_movil: { $avg: "$ingreso", window: { documents: [-2, "current"] } }
            }
        }
    },
    { $sort: { mes: 1 } }
]).toArray();


// Consulta 32: Ranking de productos dentro de cada categoria ($denseRank)
// Calcula el ingreso total por producto y utiliza $setWindowFields particionando por categoria
// para asignar un ranking ($denseRank) y el porcentaje que representa sobre el total de su categoria.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $unwind: "$items" },
    {
        $lookup: { from: "productos", localField: "items.id_producto", foreignField: "_id", as: "producto" }
    },
    { $unwind: "$producto" },
    {
        $group: {
            _id: { categoria: "$producto.categoria", producto: "$producto._id" },
            ingreso: {
                $sum: {
                    $multiply: [
                        "$items.cantidad",
                        {
                            $convert: {
                                input: {
                                    $trim: {
                                        input: {
                                            $replaceAll: {
                                                input: { $toString: "$items.precio_unit" },
                                                find: { $literal: "$" },
                                                replacement: ""
                                            }
                                        }
                                    }
                                },
                                to: "double",
                                onError: null,
                                onNull: null
                            }
                        }
                    ]
                }
            }
        }
    },
    {
        $setWindowFields: {
            partitionBy: "$_id.categoria",
            sortBy: { ingreso: -1 },
            output: {
                ranking: { $denseRank: {} },
                total_categoria: { $sum: "$ingreso", window: { documents: ["unbounded", "unbounded"] } }
            }
        }
    },
    {
        $set: {
            porcentaje_categoria: {
                $cond: [
                    { $eq: ["$total_categoria", 0] },
                    null,
                    { $multiply: [100, { $divide: ["$ingreso", "$total_categoria"] }] }
                ]
            }
        }
    },
    { $sort: { "_id.categoria": 1, ranking: 1, "_id.producto": 1 } }
]).toArray();


// Consulta 33: Segmentacion de Clientes RFM (Recency, Frequency, Monetary)
// Sobre ordenes validas calcula para cada cliente: Recency (dias desde ultima compra hasta fecha maxima
// usando $dateDiff), Frequency (ordenes) y Monetary (gasto total), y clasifica en Alto, Medio, Bajo ($bucket/$switch).
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] }, fecha_orden: { $type: "date" } } },
    { $setWindowFields: { output: { fecha_maxima: { $max: "$fecha_orden" } } } },
    {
        $group: {
            _id: "$id_cliente",
            ultima_compra: { $max: "$fecha_orden" },
            referencia: { $max: "$fecha_maxima" },
            frecuencia: { $sum: 1 },
            monetario: { $sum: "$total_orden" }
        }
    },
    {
        $set: {
            recencia: { $dateDiff: { startDate: "$ultima_compra", endDate: "$referencia", unit: "day" } }
        }
    },
    {
        $set: {
            nivel_recencia: {
                $switch: {
                    branches: [
                        { case: { $lte: ["$recencia", 30] }, then: "Alto" },
                        { case: { $lte: ["$recencia", 90] }, then: "Medio" }
                    ],
                    default: "Bajo"
                }
            },
            nivel_frecuencia: {
                $switch: {
                    branches: [
                        { case: { $gte: ["$frecuencia", 5] }, then: "Alto" },
                        { case: { $gte: ["$frecuencia", 2] }, then: "Medio" }
                    ],
                    default: "Bajo"
                }
            },
            nivel_monetario: {
                $switch: {
                    branches: [
                        { case: { $gte: ["$monetario", 1000] }, then: "Alto" },
                        { case: { $gte: ["$monetario", 300] }, then: "Medio" }
                    ],
                    default: "Bajo"
                }
            }
        }
    }
]).toArray();


// Consulta 34: Analisis de Cohortes de Retencion por Ano de Registro
// Cruza clientes y ordenes para agrupar clientes por ano de registro (cohorte) y calcular
// cuantos clientes de esa cohorte realizaron compras en cada ano calendario posterior.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] }, fecha_orden: { $type: "date" } } },
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $unwind: "$cliente" },
    { $match: { "cliente.fecha_registro": { $type: "date" } } },
    {
        $project: {
            id_cliente: 1,
            cohorte: { $year: "$cliente.fecha_registro" },
            ano_compra: { $year: "$fecha_orden" }
        }
    },
    { $match: { $expr: { $gt: ["$ano_compra", "$cohorte"] } } },
    { $group: { _id: { cohorte: "$cohorte", ano: "$ano_compra", cliente: "$id_cliente" } } },
    { $group: { _id: { cohorte: "$_id.cohorte", ano: "$_id.ano" }, clientes: { $sum: 1 } } },
    { $sort: { "_id.cohorte": 1, "_id.ano": 1 } }
]).toArray();


// Consulta 35: Market Basket Analysis (Pares de productos comprados juntos)
// En ordenes con 2 o mas items distintos, genera combinaciones de pares de id_producto
// comprados en la misma orden ($reduce o doble $unwind con prodA < prodB) para hallar los 10 pares mas frecuentes.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $project: { referencias: { $setUnion: [{ $ifNull: ["$items.id_producto", []] }, []] } } },
    { $project: { prodA: "$referencias", prodB: "$referencias" } },
    { $unwind: "$prodA" },
    { $unwind: "$prodB" },
    { $match: { $expr: { $lt: ["$prodA", "$prodB"] } } },
    { $group: { _id: { prodA: "$prodA", prodB: "$prodB" }, frecuencia: { $sum: 1 } } },
    { $sort: { frecuencia: -1, _id: 1 } },
    { $limit: 10 }
]).toArray();


// Consulta 36: Tiempo promedio entre compras sucesivas por cliente (Inter-purchase Time)
// Ordena las compras de cada cliente cronologicamente y usa $setWindowFields con $shift
// para obtener la fecha de la orden anterior, calculando el promedio de dias entre compras.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { estado: { $nin: ["Cancelada", "Devuelta"] }, fecha_orden: { $type: "date" } } },
    {
        $setWindowFields: {
            partitionBy: "$id_cliente",
            sortBy: { fecha_orden: 1, _id: 1 },
            output: { anterior: { $shift: { output: "$fecha_orden", by: -1, default: null } } }
        }
    },
    { $match: { anterior: { $ne: null } } },
    {
        $group: {
            _id: "$id_cliente",
            promedio_dias: { $avg: { $divide: [{ $subtract: ["$fecha_orden", "$anterior"] }, 86400000] } },
            intervalos: { $sum: 1 }
        }
    }
]).toArray();


// Consulta 37: Deteccion de anomalias en ordenes (Z-Score por segmento)
// Calcula la media y desviacion estandar de total_orden por segmento de cliente y etiqueta
// como 'Anomalia' aquellas ordenes cuyo total_orden supere en mas de 2.5 desviaciones estandar la media.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $match: { total_orden: { $type: "number" } } },
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $unwind: "$cliente" },
    {
        $setWindowFields: {
            partitionBy: "$cliente.segmento",
            output: { media: { $avg: "$total_orden" }, desviacion: { $stdDevPop: "$total_orden" } }
        }
    },
    {
        $set: {
            z_score: {
                $cond: [
                    { $gt: ["$desviacion", 0] },
                    { $divide: [{ $subtract: ["$total_orden", "$media"] }, "$desviacion"] },
                    0
                ]
            }
        }
    },
    {
        $project: {
            segmento: "$cliente.segmento",
            total_orden: 1,
            media: 1,
            desviacion: 1,
            z_score: 1,
            etiqueta: { $cond: [{ $gt: ["$z_score", 2.5] }, "Anomalia", "Normal"] }
        }
    }
]).toArray();


// Consulta 38: Auditoria de integridad referencial y consistencia financiera
// Verifica en un solo pipeline si existen: (a) ordenes cuyo total_orden no coincida con la suma
// de cantidad * precio_unit de sus items (tolerancia > 0.01), y (b) ordenes cuyo id_cliente no exista en clientes.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    {
        $set: {
            subtotales: {
                $map: {
                    input: { $ifNull: ["$items", []] },
                    as: "item",
                    in: {
                        $multiply: [
                            "$$item.cantidad",
                            {
                                $convert: {
                                    input: {
                                        $trim: {
                                            input: {
                                                $replaceAll: {
                                                    input: { $toString: "$$item.precio_unit" },
                                                    find: { $literal: "$" },
                                                    replacement: ""
                                                }
                                            }
                                        }
                                    },
                                    to: "double",
                                    onError: null,
                                    onNull: null
                                }
                            }
                        ]
                    }
                }
            }
        }
    },
    {
        $set: {
            total_calculado: { $sum: "$subtotales" },
            importe_verificable: { $and: [{ $isNumber: "$total_orden" }, { $not: [{ $in: [null, "$subtotales"] }] }] }
        }
    },
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    {
        $set: { diferencia: { $round: [{ $abs: { $subtract: ["$total_orden", "$total_calculado"] } }, 8] } }
    },
    {
        $facet: {
            diferencias_financieras: [
                { $match: { importe_verificable: true, diferencia: { $gt: 0.01 } } },
                { $project: { total_orden: 1, total_calculado: 1, diferencia: 1 } }
            ],
            importes_no_verificables: [{ $match: { importe_verificable: false } }, { $project: { total_orden: 1 } }],
            clientes_inexistentes: [{ $match: { "cliente.0": { $exists: false } } }, { $project: { id_cliente: 1 } }]
        }
    }
]).toArray();


// Consulta 39: Analisis de elasticidad y descuento implicito
// Para cada producto, compara el precio_unit efectivo frente a su precio_base limpio,
// calculando el descuento promedio otorgado ((precio_base - precio_unit) / precio_base) y su correlacion con unidades vendidas.
// TODO: Escribe tu consulta aqui
db.ordenes.aggregate([
    { $unwind: "$items" },
    {
        $lookup: { from: "productos", localField: "items.id_producto", foreignField: "_id", as: "producto" }
    },
    { $unwind: "$producto" },
    {
        $set: {
            base: {
                $convert: {
                    input: {
                        $trim: {
                            input: {
                                $replaceAll: {
                                    input: { $toString: "$producto.precio_base" },
                                    find: { $literal: "$" },
                                    replacement: ""
                                }
                            }
                        }
                    },
                    to: "double",
                    onError: null,
                    onNull: null
                }
            },
            precio_unit: {
                $convert: {
                    input: {
                        $trim: {
                            input: {
                                $replaceAll: {
                                    input: { $toString: "$items.precio_unit" },
                                    find: { $literal: "$" },
                                    replacement: ""
                                }
                            }
                        }
                    },
                    to: "double",
                    onError: null,
                    onNull: null
                }
            }
        }
    },
    { $match: { base: { $gt: 0 }, precio_unit: { $ne: null }, "items.cantidad": { $type: "number" } } },
    { $set: { descuento: { $divide: [{ $subtract: ["$base", "$precio_unit"] }, "$base"] } } },
    {
        $group: {
            _id: "$producto._id",
            nombre: { $first: "$producto.nombre" },
            observaciones: { $sum: 1 },
            unidades: { $sum: "$items.cantidad" },
            descuento_promedio: { $avg: "$descuento" },
            promedio_cantidad: { $avg: "$items.cantidad" },
            promedio_producto: { $avg: { $multiply: ["$descuento", "$items.cantidad"] } },
            desv_descuento: { $stdDevPop: "$descuento" },
            desv_cantidad: { $stdDevPop: "$items.cantidad" }
        }
    },
    { $set: { denominador: { $multiply: ["$desv_descuento", "$desv_cantidad"] } } },
    {
        $project: {
            nombre: 1,
            observaciones: 1,
            unidades: 1,
            descuento_promedio: 1,
            correlacion: {
                $cond: [
                    { $gt: ["$denominador", 0] },
                    {
                        $divide: [
                            {
                                $subtract: [
                                    "$promedio_producto",
                                    { $multiply: ["$descuento_promedio", "$promedio_cantidad"] }
                                ]
                            },
                            "$denominador"
                        ]
                    },
                    null
                ]
            }
        }
    }
]).toArray();


// Consulta 40: Ingenieria de Caracteristicas (ABT) para Modelo Predictivo
// Genera un dataset a nivel de cliente (_id) con variables demograficas (segmento, pais, antiguedad_dias),
// transaccionales (total_ordenes, tasa_cancelacion, gasto_total, ticket_promedio, tiempo_entrega_promedio),
// de diversidad (categorias_distintas_compradas, canal_preferido) y churn_flag (1 si >180 dias sin comprar, 0 si no).
// TODO: Escribe tu consulta aqui
db.clientes.aggregate([
    {
        $lookup: {
            from: "ordenes",
            pipeline: [
                { $match: { fecha_orden: { $type: "date" } } },
                { $sort: { fecha_orden: -1 } },
                { $limit: 1 },
                { $project: { _id: 0, fecha_orden: 1 } }
            ],
            as: "orden_mas_reciente"
        }
    },
    { $set: { fecha_referencia: { $max: [{ $first: "$orden_mas_reciente.fecha_orden" }, "$fecha_registro"] } } },
    {
        $lookup: {
            from: "ordenes",
            localField: "_id",
            foreignField: "id_cliente",
            pipeline: [
                {
                    $facet: {
                        totales: [
                            {
                                $group: {
                                    _id: null,
                                    ordenes: { $sum: 1 },
                                    canceladas: { $sum: { $cond: [{ $eq: ["$estado", "Cancelada"] }, 1, 0] } }
                                }
                            }
                        ],
                        compras: [
                            { $match: { estado: { $nin: ["Cancelada", "Devuelta"] } } },
                            {
                                $group: {
                                    _id: null,
                                    gasto: { $sum: "$total_orden" },
                                    ticket: { $avg: "$total_orden" },
                                    ultima: { $max: "$fecha_orden" },
                                    entrega: {
                                        $avg: {
                                            $cond: [
                                                { $eq: ["$estado", "Entregada"] },
                                                "$tiempo_entrega_dias",
                                                null
                                            ]
                                        }
                                    }
                                }
                            }
                        ],
                        canales: [
                            { $match: { estado: { $nin: ["Cancelada", "Devuelta"] } } },
                            { $group: { _id: "$canal_venta", compras: { $sum: 1 } } },
                            { $sort: { compras: -1, _id: 1 } },
                            { $limit: 1 }
                        ],
                        categorias: [
                            { $match: { estado: { $nin: ["Cancelada", "Devuelta"] } } },
                            { $unwind: "$items" },
                            {
                                $lookup: {
                                    from: "productos",
                                    localField: "items.id_producto",
                                    foreignField: "_id",
                                    as: "producto"
                                }
                            },
                            { $unwind: "$producto" },
                            { $group: { _id: "$producto.categoria" } },
                            { $count: "cantidad" }
                        ]
                    }
                }
            ],
            as: "actividad"
        }
    },
    { $set: { actividad: { $first: "$actividad" } } },
    {
        $set: {
            totales: { $first: "$actividad.totales" },
            compras: { $first: "$actividad.compras" },
            canal: { $first: "$actividad.canales" },
            categorias: { $first: "$actividad.categorias" }
        }
    },
    {
        $project: {
            segmento: 1,
            pais: "$direccion.pais",
            antiguedad_dias: {
                $dateDiff: {
                    startDate: "$fecha_registro",
                    endDate: "$fecha_referencia",
                    unit: "day"
                }
            },
            total_ordenes: { $ifNull: ["$totales.ordenes", 0] },
            tasa_cancelacion: {
                $cond: [
                    { $gt: ["$totales.ordenes", 0] },
                    { $divide: ["$totales.canceladas", "$totales.ordenes"] },
                    0
                ]
            },
            gasto_total: { $ifNull: ["$compras.gasto", 0] },
            ticket_promedio: { $ifNull: ["$compras.ticket", null] },
            tiempo_entrega_promedio: { $ifNull: ["$compras.entrega", null] },
            categorias_distintas_compradas: { $ifNull: ["$categorias.cantidad", 0] },
            canal_preferido: { $ifNull: ["$canal._id", null] },
            churn_flag: {
                $cond: [
                    {
                        $gt: [
                            {
                                $dateDiff: {
                                    startDate: { $ifNull: ["$compras.ultima", "$fecha_registro"] },
                                    endDate: "$fecha_referencia",
                                    unit: "day"
                                }
                            },
                            180
                        ]
                    },
                    1,
                    0
                ]
            }
        }
    }
]).toArray();
