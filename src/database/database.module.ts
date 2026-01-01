import { Module, Global, Logger } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer: MongoMemoryServer | null = null;

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: async () => {
        const logger = new Logger('DatabaseModule');
        let uri = process.env.MONGODB_URI;

        // If USE_MEMORY_DB is set or no external MongoDB is available
        if (process.env.USE_MEMORY_DB === 'true' || !uri) {
          logger.log('Starting MongoDB Memory Server...');
          mongoServer = await MongoMemoryServer.create();
          uri = mongoServer.getUri();
          logger.log(`MongoDB Memory Server started at: ${uri}`);
        }

        return {
          uri: uri || 'mongodb://localhost:27017/conversation-sessions',
        };
      },
    }),
  ],
  exports: [MongooseModule],
})
export class DatabaseModule {
  static async stopMemoryServer() {
    if (mongoServer) {
      await mongoServer.stop();
      mongoServer = null;
    }
  }
}
