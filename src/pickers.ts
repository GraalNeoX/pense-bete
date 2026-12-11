// Sélecteurs natifs Android de date et d'heure, utilisables avec await
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Heure } from './dates';

export function choisirDate(initiale = new Date()): Promise<Date | null> {
  return new Promise((resolve) => {
    DateTimePickerAndroid.open({
      value: initiale,
      mode: 'date',
      minimumDate: new Date(),
      firstDayOfWeek: 1,
      positiveButton: { label: 'OK' },
      negativeButton: { label: 'Annuler' },
      onChange: (e, d) => resolve(e.type === 'set' && d ? d : null),
    });
  });
}

export function choisirHeure(initiale: Heure = { h: 9, m: 0 }): Promise<Heure | null> {
  const base = new Date();
  base.setHours(initiale.h, initiale.m, 0, 0);
  return new Promise((resolve) => {
    DateTimePickerAndroid.open({
      value: base,
      mode: 'time',
      is24Hour: true,
      positiveButton: { label: 'OK' },
      negativeButton: { label: 'Annuler' },
      onChange: (e, d) => resolve(e.type === 'set' && d ? { h: d.getHours(), m: d.getMinutes() } : null),
    });
  });
}
