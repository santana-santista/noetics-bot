
const https = require('https');

function request(url) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            headers: {
                'User-Agent': 'NOETICS-Discord-Bot/1.0'
            }
        }, (res) => {
            let data = '';

            res.on('data', chunk => {
                data += chunk;
            });

            res.on('end', () => {
                if (res.statusCode !== 200) {
                    return reject(
                        new Error(`Erro HTTP: ${res.statusCode}`)
                    );
                }

                try {
                    resolve(JSON.parse(data));
                } catch {
                    reject(new Error('Resposta inválida da API.'));
                }
            });
        });

        req.setTimeout(10000, () => {
            req.destroy(new Error('Tempo limite excedido.'));
        });

        req.on('error', reject);
    });
}

// Busca o perfil do jogador na API da Mojang
async function getMinecraftProfile(nickname) {
    if (!nickname || !/^[a-zA-Z0-9_]{1,16}$/.test(nickname)) {
        throw new Error('Nickname Minecraft inválido.');
    }

    const profile = await request(
        `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(nickname)}`
    );

    if (!profile.id || !profile.name) {
        throw new Error('Jogador Minecraft não encontrado.');
    }

    return {
        uuid: profile.id,
        nickname: profile.name
    };
}

// Gera a URL da cabeça do jogador
function getHeadUrl(uuid, size = 128) {
    if (!uuid || !/^[a-f0-9]{32}$/i.test(uuid)) {
        throw new Error('UUID Minecraft inválido.');
    }

    return `https://mc-heads.net/avatar/${uuid}/${size}`;
}

async function getPlayerHead(nickname) {
    const profile = await getMinecraftProfile(nickname);

    return {
        ...profile,
        headUrl: getHeadUrl(profile.uuid)
    };
}

module.exports = {
    getMinecraftProfile,
    getHeadUrl,
    getPlayerHead
};
