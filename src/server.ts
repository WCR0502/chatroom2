import * as net from 'net'
//import { broadcast } from 'node:stream/iter';
const clients: Map<net.Socket,string> = new Map();
// let userCount = 0;
const server = net.createServer((socket)=>{
    // userCount++;
    let username = ``;
    // const username = `用户${userCount}`;
    // clients.set(socket, username);
    console.log(`新连接来自：(${socket.remoteAddress}:${socket.remotePort})`);
    socket.write(`请输入昵称：\n`);
    socket.on(`data`,(data) => {
        const message = data.toString().trim();
        if(!message) return;
        
        if(!username) {
            if(message.startsWith(`/`)) {
                socket.write(`npc；请不要以 / 作为姓名开头，请重新命名\n`);
                return;
            }
            const newName = message;
            if ([...clients.values()].includes(newName)) {
                socket.write('系统: 该昵称已被使用，请换一个：\n');
                return;
            }
            username = newName;
            clients.set(socket, username);
            console.log(`${username}加入聊天`)
            socket.write(`npc:欢迎您加入聊天室\n`);
            broadcast(`${username}加入了聊天室`, socket);
            return;
        }
        if(message === `/list`||message ===`/user`) {
            const userList = [...clients.values()].join(`,`);
            socket.write(`在线用户共${clients.size}人：${userList}\n`);
            return;
        }
        if (message === '/help') {
            socket.write('系统: 可用命令：\n');
            socket.write('  /list  或 /users  - 查看在线用户\n');
            socket.write('  /help            - 显示帮助\n');
            return;
        }
        console.log(`${username} 说：${message}`);
        broadcast(`${username}: ${message}`, socket);
    })
    // socket.write(`npc: 欢迎来到聊天室，你的身份是 ${username}\n`)
    // broadcast(`${username}加入了聊天室`, socket);
    // socket.on(`data`, (data)=>{
    //     let message = data.toString().trim();
    //     if(message) {
    //         console.log(`${username} 说：${message}`);
    //         broadcast(`${username}: ${message}`, socket);
    //     }
    // });
    socket.on(`end`, () => {
        console.log(`${username}断开了连接`);
        broadcast(`${username}离开了聊天室`, socket);
        clients.delete(socket);
    });
    socket.on(`error`, (err)=> {
        console.error(`${username}的连接出错`, err.message);
        clients.delete(socket);
    });
});
function broadcast(message: string, sender: net.Socket) {
    clients.forEach((name, client) => {
        if(client !== sender) {
            client.write(`${message}`);
        }
    })
};
const PORT = 9000;
server.listen(PORT, ()=> {
    console.log(`聊天室服务器已启动，监听端口为${PORT}`);
})