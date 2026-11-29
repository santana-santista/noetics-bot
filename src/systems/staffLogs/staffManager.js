
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MessageFlags
} = require('discord.js');

const staffDatabase = require('./staffDatabase');
const staffHead = require('./staffHead');

const LOG_CHANNEL_ID = '1574049563986370600';

const STAFF_ROLE_IDS = [
    '1574055430055796837',
    '1574055515850539038',
    '1574055014941597828',
    '1574055110362009661',
    '1574054966497386666'
];

function getStaffRoles(member) {
    return STAFF_ROLE_IDS.filter(roleId =>
        member.roles.cache.has(roleId)
    );
}

function isStaff(member) {
    return getStaffRoles(member).length > 0;
}

function getRoleNames(guild, roleIds) {
    return roleIds.map(roleId => {
        const role = guild.roles.cache.get(roleId);
        return role ? role.name : `Cargo ${roleId}`;
    });
}

function getAction(action) {
    const actions = {
        'ENTRADA NA EQUIPE': '🟢 Entrada na equipe',
        'PROMOÇÃO': '🔵 Promoção',
        'REBAIXAMENTO': '🟡 Rebaixamento',
        'SAÍDA DA EQUIPE': '🔴 Saída da equipe',
        'SAÍDA DO SERVIDOR': '⚫ Saída do servidor'
    };

    return actions[action] || action;
}

async function sendStaffLog(guild, {
    member,
    action,
    roleName,
    executor
}) {
    try {
        const channel = await guild.channels.fetch(LOG_CHANNEL_ID)
            .catch(() => null);

        if (!channel || !channel.isTextBased()) {
            console.error('[STAFF LOGS] Canal não encontrado.');
            return false;
        }

        const registered = staffDatabase.find(member.id);

        let minecraftNickname = registered?.minecraft_nick || null;
        let headUrl = null;

        if (minecraftNickname) {
            try {
                const player = await staffHead.getPlayerHead(
                    minecraftNickname
                );

                minecraftNickname = player.nickname;
                headUrl = player.headUrl;

                staffDatabase.updateUUID(member.id, player.uuid);
            } catch (error) {
                console.error(
                    '[STAFF LOGS] Erro ao buscar cabeça Minecraft:',
                    error.message
                );
            }
        }

        const timestamp = Math.floor(Date.now() / 1000);

        const memberInfo = [
            `**${member.user.username}**`,
            minecraftNickname
                ? `\`${minecraftNickname}\``
                : null,
            roleName || null
        ].filter(Boolean).join(' · ');

        const details = [
            `${getAction(action)} · <t:${timestamp}:f>`,
            executor ? `por <@${executor.id}>` : null
        ].filter(Boolean).join(' · ');

        const container = new ContainerBuilder();

        if (headUrl) {
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(memberInfo)
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder().setURL(headUrl)
                );

            container.addSectionComponents(section);
        } else {
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(memberInfo)
            );
        }

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(details)
        );

        await channel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

        return true;

    } catch (error) {
        console.error('[STAFF LOGS] Erro ao publicar registro:', error);
        return false;
    }
}

module.exports = {
    LOG_CHANNEL_ID,
    STAFF_ROLE_IDS,
    getStaffRoles,
    getRoleNames,
    isStaff,
    sendStaffLog
};
