import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    MessageFlags,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelSelectMenuBuilder,
    RoleSelectMenuBuilder,
    LabelBuilder,
    ChannelType,
} from 'discord.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { createEmbed, successEmbed, infoEmbed, warningEmbed, buildUserErrorEmbed } from '../../utils/embeds.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
import { getGuildConfig, setConfigValue } from '../../services/config/guildConfig.js';
import ConfigService from '../../services/config/configService.js';
import { logger } from '../../utils/logger.js';
import { botConfig, getCommandPrefix } from '../../config/bot.js';

const DASHBOARD_CUSTOM_ID = 'config_select';
const WIZARD_BUTTON_ID = 'config_wizard';
const activeWizardSessions = new Set();

const DM_DISABLED_HELP = [
    '1. Haz clic derecho en el nombre del servidor (en móvil, toca el nombre en la parte superior).',
    '2. Abre **Ajustes de privacidad**.',
    '3. Activa **Permitir mensajes directos de miembros del servidor**.',
    '4. Haz clic de nuevo en **Iniciar el asistente de configuración**.',
].join('\n');

async function notifyWizardStarted(buttonInteraction) {
    await buttonInteraction.followUp({
 embeds: [infoEmbed(
            'Asistente iniciado',
            'Revisa tus mensajes directos. Allí encontrarás la primera pregunta. Responde cada pregunta en ese chat. Escribe `skip` para conservar el valor actual.',
        )],
        flags: MessageFlags.Ephemeral,
    }).catch(() => {});
}

async function notifyWizardDmBlocked(buttonInteraction) {
    await replyUserError(buttonInteraction, {
        type: ErrorTypes.USER_INPUT,
 message: `No pude enviarte un mensaje directo. Activa los mensajes directos para este servidor y vuelve a intentarlo.\n\n${DM_DISABLED_HELP}`,
    }).catch(() => {});
}

function formatChannelMention(guild, channelId) {
    if (!channelId) {
        return '`Sin configurar`';
    }
    const channel = guild.channels.cache.get(channelId);
    return channel ? `<#${channelId}>` : `#${channelId}`;
}

function formatRoleMention(guild, roleId) {
    if (!roleId) {
        return '`Sin configurar`';
    }
    const role = guild.roles.cache.get(roleId);
    return role ? `<@&${roleId}>` : `@${roleId}`;
}

function getBotPresenceText() {
    const activity = botConfig.presence?.activities?.[0];
    if (!activity?.name) {
        return '`Not configured`';
    }

    const typeLabels = ['Playing', 'Streaming', 'Listening to', 'Watching', '', 'Competing in'];
    const typeLabel = typeLabels[activity.type];
    if (!typeLabel) {
        return activity.name;
    }

    return `${typeLabel} **${activity.name}**`;
}

function getThemeColorLines() {
    const colors = botConfig.embeds.colors;
    return [
        `Primario \`${colors.primary}\` · Success \`${colors.success}\``,
        `Advertencia \`${colors.warning}\` · Error \`${colors.error}\``,
    ].join('\n');
}

function buildDashboardEmbed(config, guild) {
    const setupDone = config.setupWizardCompleted;

 return createEmbed({
 title: 'Configuración del servidor',
 description: `Configuración principal de **${guild.name}**. Selecciona una opción o inicia el asistente.`,
        color: 'info',
        fields: [
            {
 name: 'Prefijo del servidor',
                value: `\`${config.prefix || getCommandPrefix()}\``,
                inline: true,
            },
            {
 name: 'Rol de moderación',
                value: formatRoleMention(guild, config.modRole),
                inline: true,
            },
            {
 name: 'Canal de registros',
                value: formatChannelMention(guild, config.logging?.channels?.audit),
                inline: true,
            },
            {
 name: 'Estado del bot',
                value: getBotPresenceText(),
                inline: false,
            },
            {
 name: 'Tema de los mensajes',
                value: `${getThemeColorLines()}\n-# Los colores se configuran en los ajustes del bot y se aplican en todo el servidor.`,
                inline: false,
            },
            {
 name: 'Acceso a comandos',
                value: 'Usa `/commands dashboard` para activar o desactivar comandos y subcomandos.',
                inline: false,
            },
            {
 name: `configuración`,
                value: setupDone
                    ? 'El asistente se completó. Puedes iniciarlo de nuevo para actualizar los ajustes.'
                    : 'Inicia el asistente para configurar el servidor.',
                inline: false,
            },
        ],
        footer: 'El panel se cierra tras 10 minutos de inactividad.',
    });
}

function buildSettingsSelect(guildId) {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`${DASHBOARD_CUSTOM_ID}:${guildId}`)
 .setPlaceholder('Selecciona un ajuste para editar...')
            .addOptions(
                new StringSelectMenuOptionBuilder()
 .setLabel('Prefijo del servidor')
 .setDescription('Cambia el prefijo de los comandos de texto')
                    .setValue('prefix'),

                new StringSelectMenuOptionBuilder()
 .setLabel('Rol de moderación')
 .setDescription('Rol utilizado para los comandos de moderación')
                    .setValue('modRole'),

                new StringSelectMenuOptionBuilder()
 .setLabel('Canal de registros')
 .setDescription('Canal para los mensajes de registro del sistema')
                    .setValue('logChannelId')

            ),
    );
}

function buildButtonRow(config, guildId) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`${WIZARD_BUTTON_ID}:${guildId}`)
 .setLabel(config.setupWizardCompleted ? 'Iniciar de nuevo el asistente de configuración' : 'Iniciar el asistente de configuración')
            .setStyle(config.setupWizardCompleted ? ButtonStyle.Secondary : ButtonStyle.Success),
    );
}

function extractId(value) {
    if (!value || typeof value !== 'string') return null;

    const channelMention = value.match(/<#!?(\d{17,19})>/);
    if (channelMention) return channelMention[1];

    const roleMention = value.match(/<@&(\d{17,19})>/);
    if (roleMention) return roleMention[1];

    const digits = value.match(/^(\d{17,19})$/);
    if (digits) return digits[1];

    return null;
}

async function askQuestion(dmChannel, userId, prompt, stepNumber, totalSteps) {
    await dmChannel.send({
 embeds: [createEmbed({
 title: `Pregunta ${stepNumber}/${totalSteps}`,
 description: prompt,
            color: 'primary',
        })],
    });

    const collected = await dmChannel.awaitMessages({
        filter: (message) => message.author.id === userId && !message.author.bot,
        max: 1,
        time: 180_000,
    }).catch(() => null);

    if (!collected || !collected.size) {
        await dmChannel.send({
            embeds: [buildUserErrorEmbed(ErrorTypes.RATE_LIMIT, 'No respondiste a tiempo. Cuando quieras, inicia de nuevo el asistente.')],
        });
        return null;
    }

    const answer = collected.first().content.trim();
    if (answer.toLowerCase() === 'cancel') {
        await dmChannel.send({
 embeds: [infoEmbed('asistente cancelado', 'El asistente se detuvo. Los cambios guardados siguen aplicados.')],
        });
        return { cancelled: true };
    }

    return { answer };
}

function formatSavedAck(key, value, guild) {
    if (key === 'prefix') {
        return `Se guardó el prefijo del servidor: \`${value}\`.`;
    }

    if (key === 'logChannelId') {
        if (value === null) {
            return 'Se quitó el canal de registros.';
        }
        const channel = guild.channels.cache.get(value);
        return `Se guardó el canal de registros: ${channel ?? `<#${value}>`}.`;
    }

    if (key === 'modRole') {
        if (value === null) {
            return 'Se quitó el rol de moderación.';
        }
        const role = guild.roles.cache.get(value);
        return `Se guardó el rol de moderación: ${role ?? `<@&${value}>`}.`;
    }

    return 'Se guardó el ajuste.';
}

async function validateGuildChannelId(guild, channelId) {
    const channel = guild.channels.cache.get(channelId) ?? await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
        throw new Error('No se encontró el canal en este servidor o no es un canal de texto.');
    }
    return channel.id;
}

async function validateGuildRoleId(guild, roleId) {
    const role = guild.roles.cache.get(roleId) ?? await guild.roles.fetch(roleId).catch(() => null);
    if (!role) {
        throw new Error('No se encontró el rol en este servidor.');
    }
    return role.id;
}

async function refreshDashboard(rootInteraction, config, guild) {
    const embed = buildDashboardEmbed(config, guild);
    const components = [buildButtonRow(config, guild.id), buildSettingsSelect(guild.id)];
    await InteractionHelper.safeEditReply(rootInteraction, { embeds: [embed], components }).catch(() => {});
}

async function runSetupWizard(buttonInteraction, config, guild, client, rootInteraction) {
    const user = buttonInteraction.user;

    if (activeWizardSessions.has(user.id)) {
        await buttonInteraction.followUp({
 embeds: [warningEmbed('Asistente en curso', 'Ya tienes un asistente abierto en tus mensajes directos. Responde allí para continuar o escribe `cancel` para detenerlo.')],
            flags: MessageFlags.Ephemeral,
        }).catch(() => {});
        return;
    }

    activeWizardSessions.add(user.id);

    let dmChannel;

    try {
        dmChannel = await user.createDM();
    } catch (error) {
        logger.warn('Failed to create DM channel for setup wizard', { userId: user.id, error: error.message });
        await notifyWizardDmBlocked(buttonInteraction);
        return;
    } finally {
        if (!dmChannel) {
            activeWizardSessions.delete(user.id);
        }
    }

    const prompts = [
        {
            key: 'prefix',
            skipMessage: 'Se conservará el prefijo actual del servidor.',
            question: '¿Qué prefijo usarán los comandos de este servidor?\nActual: `' + (config.prefix || getCommandPrefix()) + '`\nEscribe `skip` para conservarlo o `cancel` para detener el asistente.',
            parse: async (answer) => {
                const normalized = answer.trim();
                if (normalized.toLowerCase() === 'skip') return undefined;
                if (/\s/.test(normalized) || normalized.length < 1 || normalized.length > 10) {
                    throw new Error('El prefijo debe tener entre 1 y 10 caracteres y no puede incluir espacios.');
                }
                return normalized;
            },
        },
        {
            key: 'logChannelId',
            skipMessage: 'Se conservará el canal de registros actual.',
            question: '¿En qué canal se publicarán los registros del bot?\nEnvía una mención o el ID del canal. Escribe `none` para quitarlo, `skip` para conservar el valor actual o `cancel` para detener el asistente.',
            parse: async (answer) => {
                const normalized = answer.trim();
                if (normalized.toLowerCase() === 'skip') return undefined;
                if (normalized.toLowerCase() === 'none') return null;
                const id = extractId(normalized);
                if (!id) throw new Error('Proporciona una mención válida o el ID de un canal de este servidor.');
                return validateGuildChannelId(guild, id);
            },
        },
        {
            key: 'modRole',
            skipMessage: 'Se conservará el rol de moderación actual.',
            question: '¿Qué rol se asignará al equipo de moderación?\nEnvía una mención o el ID del rol. Escribe `none` para quitarlo, `skip` para conservar el valor actual o `cancel` para detener el asistente.',
            parse: async (answer) => {
                const normalized = answer.trim();
                if (normalized.toLowerCase() === 'skip') return undefined;
                if (normalized.toLowerCase() === 'none') return null;
                const id = extractId(normalized);
                if (!id) throw new Error('Proporciona una mención válida o el ID de un rol de este servidor.');
                return validateGuildRoleId(guild, id);
            },
        },
    ];

    const changes = {};
    const errors = [];
    let wizardCancelled = false;

    try {
        try {
            await dmChannel.send({
 embeds: [createEmbed({
 title: 'Asistente de configuración',
 description: 'Responde cada pregunta en este mensaje directo.\n\nEscribe `skip` para conservar el valor actual.\nEscribe `cancel` para detener el asistente.',
                    color: 'info',
                })],
            });
        } catch (error) {
            logger.warn('Failed to send setup wizard DM', { userId: user.id, error: error.message });
            await notifyWizardDmBlocked(buttonInteraction);
            return;
        }

        await notifyWizardStarted(buttonInteraction);

        for (let index = 0; index < prompts.length; index++) {
            const prompt = prompts[index];
            let answered = false;

            while (!answered) {
                const result = await askQuestion(
                    dmChannel,
                    user.id,
                    prompt.question,
                    index + 1,
                    prompts.length,
                );

                if (result === null) {
                    wizardCancelled = true;
                    answered = true;
                    break;
                }

                if (result.cancelled) {
                    wizardCancelled = true;
                    answered = true;
                    break;
                }

                try {
                    const value = await prompt.parse(result.answer);

                    if (value === undefined) {
                        await dmChannel.send({
 embeds: [infoEmbed('Saltado', prompt.skipMessage)],
                        });
                    } else {
                        await ConfigService.updateSetting(client, guild.id, prompt.key, value, user.id);
                        changes[prompt.key] = value;
                        await dmChannel.send({
 embeds: [successEmbed('Guardado', formatSavedAck(prompt.key, value, guild))],
                        });

                        try {
                            const updatedConfig = await getGuildConfig(client, guild.id);
                            await refreshDashboard(rootInteraction, updatedConfig, guild);
                        } catch (refreshError) {
                            logger.debug('Failed to refresh dashboard during setup wizard', { error: refreshError.message });
                        }
                    }

                    answered = true;
                } catch (error) {
                    errors.push(`• ${prompt.key}: ${error.message}`);
                    await dmChannel.send({
                        embeds: [buildUserErrorEmbed(ErrorTypes.VALIDATION, `${error.message}\n\nResponde de nuevo con un valor válido, \`skip\` o \`cancel\`.`)],
                    });
                }
            }

            if (wizardCancelled) {
                break;
            }
        }

        if (!wizardCancelled) {
            try {
                await setConfigValue(client, guild.id, 'setupWizardCompleted', true);
            } catch (error) {
                logger.warn('Failed to persist setupWizardCompleted flag', { guildId: guild.id, error: error.message });
            }
        }

        const summaryTitle = wizardCancelled
            ? (Object.keys(changes).length > 0 ? 'Asistente detenido' : 'Asistente cancelado')
            : (errors.length > 0 ? 'Configuración completada' : 'Configuración completada');

        const summaryBody = wizardCancelled
            ? (Object.keys(changes).length > 0
                ? `El asistente se detuvo. Se guardaron **${Object.keys(changes).length}** ajustes.`
                : 'El asistente se detuvo antes de guardar cambios.')
            : (Object.keys(changes).length > 0
                ? `Se actualizaron **${Object.keys(changes).length}** ajustes.${errors.length > 0 ? ' Algunas respuestas necesitaron varios intentos.' : ''}`
                : 'No se aplicaron cambios.');

 const summaryEmbed = createEmbed({
 title: wizardCancelled ? `Cancelado: ${summaryTitle}` : `Completado: ${summaryTitle}`,
 description: summaryBody,
            color: wizardCancelled ? 'warning' : (errors.length > 0 ? 'warning' : 'success'),
        });

        if (errors.length > 0) {
            const uniqueErrors = [...new Set(errors)];
 summaryEmbed.addFields({ name: 'Problemas', value: uniqueErrors.join('\n').slice(0, 1024) });
        }

        await dmChannel.send({ embeds: [summaryEmbed] });

        try {
            const updatedConfig = await getGuildConfig(client, guild.id);
            await refreshDashboard(rootInteraction, updatedConfig, guild);
        } catch (error) {
            logger.debug('Failed to refresh dashboard after wizard completion', { error: error.message });
        }
    } finally {
        activeWizardSessions.delete(user.id);
    }
}

async function showSettingModal(selectInteraction, guildId, setting) {
    const modalCustomId = `config_wizard_modal:${setting}:${guildId}`;

    if (setting === 'logChannelId') {
        const modal = new ModalBuilder()
            .setCustomId(modalCustomId)
 .setTitle('Actualizar el canal de registros');

        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId('log_channel')
 .setPlaceholder('Selecciona un canal de texto...')
            .setMinValues(1)
            .setMaxValues(1)
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true);

        const channelLabel = new LabelBuilder()
 .setLabel('Canal de registros')
 .setDescription('Canal donde se enviarán los mensajes de registro')
            .setChannelSelectMenuComponent(channelSelect);

        modal.addLabelComponents(channelLabel);
        await selectInteraction.showModal(modal);
        return;
    }

    if (setting === 'modRole') {
        const modal = new ModalBuilder()
            .setCustomId(modalCustomId)
 .setTitle('Actualizar el rol de moderación');

        const roleSelect = new RoleSelectMenuBuilder()
            .setCustomId('mod_role')
 .setPlaceholder('Selecciona un rol de moderación...')
            .setMinValues(1)
            .setMaxValues(1)
            .setRequired(true);

        const roleLabel = new LabelBuilder()
 .setLabel('Rol de moderación')
 .setDescription('Rol utilizado para los comandos de moderación')
            .setRoleSelectMenuComponent(roleSelect);

        modal.addLabelComponents(roleLabel);
        await selectInteraction.showModal(modal);
        return;
    }

    const modal = new ModalBuilder()
        .setCustomId(modalCustomId)
 .setTitle('Actualizar el prefijo del servidor');

    const textInput = new TextInputBuilder()
        .setCustomId('value')
 .setLabel('Nuevo prefijo (1-10 caracteres, sin espacios)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMinLength(1)
        .setMaxLength(10);

    modal.addComponents(new ActionRowBuilder().addComponents(textInput));
    await selectInteraction.showModal(modal);
}

function resolveSettingModalValue(setting, submitted) {
    if (setting === 'logChannelId') {
        const channelId = submitted.fields.getField('log_channel')?.values?.[0];
        if (!channelId) {
            throw new Error('Selecciona un canal de registros.');
        }
        return channelId;
    }

    if (setting === 'modRole') {
        const roleId = submitted.fields.getField('mod_role')?.values?.[0];
        if (!roleId) {
            throw new Error('Selecciona un rol de moderación.');
        }
        return roleId;
    }

    const prefix = submitted.fields.getTextInputValue('value')?.trim();
    if (!prefix || prefix.length < 1 || prefix.length > 10 || /\s/.test(prefix)) {
        throw new Error('El prefijo debe tener entre 1 y 10 caracteres y no puede incluir espacios.');
    }
    return prefix;
}

function buildSettingSuccessMessage(setting, value, guild) {
    if (setting === 'logChannelId') {
        const channel = guild.channels.cache.get(value);
        return `Se estableció el canal de registros: ${channel ?? `<#${value}>`}.`;
    }

    if (setting === 'modRole') {
        const role = guild.roles.cache.get(value);
        return `Se estableció el rol de moderación: ${role ?? `<@&${value}>`}.`;
    }

    return `Se estableció el prefijo del servidor: \`${value}\`.`;
}

async function handleSettingModalSubmit(selectInteraction, rootInteraction, setting, guildId, client) {
    const modalCustomId = `config_wizard_modal:${setting}:${guildId}`;

    const submitted = await selectInteraction
        .awaitModalSubmit({
            filter: (modalInteraction) =>
                modalInteraction.customId === modalCustomId &&
                modalInteraction.user.id === selectInteraction.user.id,
            time: 120_000,
        })
        .catch(() => null);

    if (!submitted) {
        return;
    }

    try {
        const value = resolveSettingModalValue(setting, submitted);
        await ConfigService.updateSetting(client, guildId, setting, value, submitted.user.id);

        await submitted.reply({
 embeds: [successEmbed('configuración actualizada', buildSettingSuccessMessage(setting, value, submitted.guild))],
            flags: MessageFlags.Ephemeral,
        });

        const updatedConfig = await getGuildConfig(client, guildId);
        await refreshDashboard(rootInteraction, updatedConfig, submitted.guild);
    } catch (error) {
        logger.error('Config wizard modal submit error:', error);
        await replyUserError(submitted, {
            type: ErrorTypes.CONFIGURATION,
 message: error.message || 'Vuelve a intentarlo.',
        }).catch(() => {});
    }
}

export default {
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('configwizard')
 .setDescription('Abre el panel de configuración del servidor y el asistente')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false),
    category: 'Core',

    async execute(interaction) {
        try {
            const deferSuccess = await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
            if (!deferSuccess) {
                return;
            }

            if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
                return replyUserError(interaction, {
                    type: ErrorTypes.PERMISSION,
 message: 'Necesitas el permiso **Administrar servidor** para usar este comando.',
                });
            }

            const guildConfig = await getGuildConfig(interaction.client, interaction.guildId);
            const embed = buildDashboardEmbed(guildConfig, interaction.guild);
            const components = [buildButtonRow(guildConfig, interaction.guildId), buildSettingsSelect(interaction.guildId)];

            await InteractionHelper.safeEditReply(interaction, { embeds: [embed], components });

            const replyMessage = await interaction.fetchReply().catch(() => null);
            if (!replyMessage) {
                return;
            }

            const collectorFilter = (componentInteraction) =>
                componentInteraction.user.id === interaction.user.id &&
                componentInteraction.customId.includes(`:${interaction.guildId}`);

            const componentCollector = replyMessage.createMessageComponentCollector({
                filter: collectorFilter,
                time: 600_000,
            });

            componentCollector.on('collect', async (componentInteraction) => {
                try {
                    if (componentInteraction.isButton()) {
                        await componentInteraction.deferUpdate();

                        if (componentInteraction.customId.startsWith(`${WIZARD_BUTTON_ID}:`)) {
                            const latestConfig = await getGuildConfig(interaction.client, interaction.guildId);
                            await runSetupWizard(componentInteraction, latestConfig, interaction.guild, interaction.client, interaction);
                        }
                        return;
                    }

                    if (componentInteraction.isStringSelectMenu()) {
                        const selected = componentInteraction.values[0];
                        await showSettingModal(componentInteraction, interaction.guildId, selected);
                        await handleSettingModalSubmit(
                            componentInteraction,
                            interaction,
                            selected,
                            interaction.guildId,
                            interaction.client,
                        );
                    }
                } catch (error) {
                    logger.error('Config dashboard interaction error:', error);
                    await replyUserError(componentInteraction, {
                        type: ErrorTypes.UNKNOWN,
 message: 'No se pudo procesar la selección. Vuelve a intentarlo.',
                    }).catch(() => {});
                }
            });
        } catch (error) {
            logger.error('Config command error:', error);
            await replyUserError(interaction, {
                type: ErrorTypes.CONFIGURATION,
 message: 'No se pudo abrir el panel de configuración. Vuelve a intentarlo.',
            });
        }
    },
};
