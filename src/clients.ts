import * as net from 'net'
import * as readline from 'readline'
// 连接服务器的地址和端口
const HOST = '127.0.0.1';   // 本机
const PORT = 9000;
const client = net.createConnection({host: HOST, port: PORT}, ()=>{
    console.log(`已加入聊天室服务器`);
})
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: ''
});
client.on('data', (data)=>{
    console.log(data.toString().trim());
});
client.on('end',()=> {
    console.log('服务器已断开连接');
    rl.close;
});
client.on('error', (err) => {
  console.error('连接错误:', err.message);
});
rl.on('line', (line) => {
  if (line.trim()) {
    client.write(line.trim());
  }
});