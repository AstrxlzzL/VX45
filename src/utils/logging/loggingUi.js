// loggingUi.js

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from 'discord.js';
import { EVENT_TYPES } from '../../services/loggingService.js';

const EVENT_TYPES_BY_CATEGORY = Object.values(EVENT_TYPES).reduce((accumulator, eventType) => {
  const [category] = eventType.split('.');
  if (!accumulator[category]) {
    accumulator[category] = [];
  }
  accumulator[category].push(eventType);
  return accumulator;
}, {});

export const DASHBOARD_CATEGORIES = [
  'moderation',
  'message',
  'role',
  'member',
  'leveling',
  'reactionrole',
  'giveaway',
  'counter',
  'application',
  'report',
];

const DASHBOARD_CATEGORY_EMOJIS = {};

export const DASHBOARD_CATEGORY_LABELS = {
  moderation: 'Moderation',
  message: 'Mensajes',
  role: 'Roles',
  member: 'Members',
  leveling: 'Leveling',
  reactionrole: 'Reaction Roles',
  giveaway: 'Giveaways',
  counter: 'Counters',
  application: 'Applications',
  report: 'Reports',
};

function createBackButton() {
  return new ButtonBuilder()
    .setCustomId('log_dash_back')
    .setLabel('Volver al panel')
    .setStyle(ButtonStyle.Secondary);
}

function createCategoryToggleButtons(enabledEvents = {}, loggingHabilitado = false) {
  const buttons = DASHBOARD_CATEGORIES.map((category) => {
    const wildcardDeshabilitado = enabledEvents[`${category}.*`] === false;
    const categoryEvents = EVENT_TYPES_BY_CATEGORY[category] || [];
    const allHabilitado = categoryEvents.length === 0
      ? true
      : categoryEvents.every((t) => enabledEvents[t] !== false);
    const isHabilitado = loggingHabilitado && !wildcardDeshabilitado && allHabilitado;
    const label = DASHBOARD_CATEGORY_LABELS[category] || category;

    return new ButtonBuilder()
      .setCustomId(`log_dash_toggle:${category}.*`)
      .setLabel(label)
      .setStyle(isHabilitado ? ButtonStyle.Success : ButtonStyle.Danger);
  });

  const rows = [];
  for (let i = 0; i < buttons.length; i += 5) {
    rows.push(new ActionRowBuilder().addComponents(buttons.slice(i, i + 5)));
  }
  return rows;
}

export function createLoggingMainMenuSelect() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('log_dash_menu')
      .setPlaceholder('Elija una opción para configurar...')
      .addOptions(
        new StringSelectMenuOptionBuilder()
          .setLabel('Establecer canal de registro de auditoría')
          .setDescription('Moderación, mensajes, miembros, roles, etc.')
          .setValue('set:audit')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Establecer canal de aplicaciones')
          .setDescription('Nuevas aplicaciones y actualizaciones de revisión.')
          .setValue('set:applications')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Establecer canal de informes')
          .setDescription('Informes de usuarios presentados a través de /report')
          .setValue('set:reports')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Borrar canal de auditoría')
          .setValue('clear:audit')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Borrar canal de aplicaciones')
          .setValue('clear:applications')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Borrar canal de informes')
          .setValue('clear:reports')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Categorías de eventos')
          .setDescription('Alternar qué tipos de registros se envían')
          .setValue('view:categories')
          ,
        new StringSelectMenuOptionBuilder()
          .setLabel('Administrador de filtros excluidos')
          .setDescription('Saltar registros de usuarios o canales específicos')
          .setValue('view:filters')
          ,
      ),
  );
}

export function createLoggingMainActionRow(loggingHabilitado = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('log_dash_toggle:audit_enabled')
      .setLabel('registro de auditoria')
      .setStyle(loggingHabilitado ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('log_dash_refresh')
      .setLabel('Refrescar')
      .setStyle(ButtonStyle.Primary),
  );
}

export function createLoggingDashboardComponents(_enabledEvents, loggingHabilitado = false) {
  return [
    createLoggingMainMenuSelect(),
    createLoggingMainActionRow(loggingHabilitado),
  ];
}

export function createLoggingCategoryViewComponents(enabledEvents, loggingHabilitado = false) {
  const categoryRows = createCategoryToggleButtons(enabledEvents, loggingHabilitado);

  const actionRow = new ActionRowBuilder().addComponents(
    createBackButton(),
    new ButtonBuilder()
      .setCustomId('log_dash_toggle:all')
      .setLabel('Alternar todas las categorías')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('log_dash_refresh')
      .setLabel('Refrescar')
      .setStyle(ButtonStyle.Primary),
  );

  return [...categoryRows, actionRow];
}

export function createLoggingFilterComponents() {
  return [
    new ActionRowBuilder().addComponents(
      createBackButton(),
      new ButtonBuilder()
        .setCustomId('log_dash_add_filter:user')
        .setLabel('Agregar filtro de usuario')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('log_dash_add_filter:channel')
        .setLabel('Agregar filtro de canal')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('log_dash_remove_filter')
        .setLabel('Quitar filtro')
        .setStyle(ButtonStyle.Danger),
    ),
  ];
}

export { EVENT_TYPES_BY_CATEGORY };
