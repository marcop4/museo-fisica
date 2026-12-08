const EARTH_HORIZONTAL_FIELD_MICROTESLA = 20;
const VACUUM_PERMEABILITY = 4 * Math.PI * 1e-7;

/**
 * Modelo didáctico de un alambre recto largo, alineado norte-sur y centrado
 * sobre o bajo la aguja. Omite el retorno del circuito y otros campos locales.
 * La componente terrestre horizontal de 20 µT es ilustrativa.
 *
 * @param {object} settings
 * @param {boolean} settings.active Circuito cerrado cuando es true.
 * @param {1|-1} settings.direction Corriente convencional hacia el norte (+1)
 *   o hacia el sur (-1).
 * @param {number} settings.currentA Magnitud de la corriente en amperios.
 * @param {number} settings.distanceCm Separación perpendicular en centímetros.
 * @param {'arriba'|'abajo'} settings.position Posición del alambre respecto a la aguja.
 * @returns {{wireField: number, earthField: number, angle: number, signedEastField: number}}
 *   Los campos están en µT. El ángulo se mide en grados desde el norte magnético,
 *   con valores positivos hacia el este y negativos hacia el oeste.
 */
export function computeOersted({ active, direction, currentA, distanceCm, position }) {
  const current = active ? currentA * direction : 0;
  const distanceMeters = distanceCm / 100;
  const eastFieldAboveWire =
    (VACUUM_PERMEABILITY * current / (2 * Math.PI * distanceMeters)) * 1e6;
  const wireField = Math.abs(eastFieldAboveWire);

  // Con corriente hacia el norte, por encima del alambre el campo apunta al este.
  const positionSign = position === 'abajo' ? 1 : -1;
  const signedEastField = wireField === 0 ? 0 : positionSign * eastFieldAboveWire;
  const earthField = EARTH_HORIZONTAL_FIELD_MICROTESLA;
  const angle = Math.atan2(signedEastField, earthField) * 180 / Math.PI;

  return { wireField, earthField, angle, signedEastField };
}
