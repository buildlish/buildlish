import { Queue, Worker, QueueEvents, Job, JobsOptions } from 'bullmq'
import { cache } from '../cache'
import { logger } from '../logger'

export interface QueueConfig {
  name: string
  concurrency?: number
  defaultJobOptions?: JobsOptions
}

export class QueueManager {
  private queues = new Map<string, Queue>()
  private workers = new Map<string, Worker>()
  private events = new Map<string, QueueEvents>()
  private connection: any
  private queueName?: string
  private currentQueue?: Queue
  private currentWorker?: Worker

  constructor(queueName?: string) {
    const connection = cache.getClient()
    this.connection = connection

    if (queueName) {
      this.queueName = queueName
      this.currentQueue = this.createQueue({ name: queueName })
    }
  }

  createQueue<T = any>(config: QueueConfig): Queue<T> {
    if (this.queues.has(config.name)) {
      return this.queues.get(config.name) as Queue<T>
    }

    const queue = new Queue<T>(config.name, {
      connection: this.connection,
      defaultJobOptions: config.defaultJobOptions || {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000
        },
        removeOnComplete: {
          count: 100
        },
        removeOnFail: {
          count: 50
        }
      }
    })

    this.queues.set(config.name, queue)

    const events = new QueueEvents(config.name, {
      connection: this.connection
    })

    events.on('completed', ({ jobId }) => {
      logger.info(`Job completed: ${jobId}`)
    })

    events.on('failed', ({ jobId, failedReason }) => {
      logger.error(`Job failed: ${jobId}`, { reason: failedReason })
    })

    this.events.set(config.name, events)

    return queue
  }

  createWorker<T = any>(
    queueName: string,
    processor: (job: Job<T>) => Promise<any>,
    concurrency = 1
  ): Worker<T> {
    if (this.workers.has(queueName)) {
      return this.workers.get(queueName) as Worker<T>
    }

    const worker = new Worker<T>(
      queueName,
      async (job) => {
        logger.info(`Processing job ${job.id} from queue ${queueName}`)
        try {
          const result = await processor(job)
          logger.info(`Job ${job.id} processed successfully`)
          return result
        } catch (error) {
          logger.error(`Job ${job.id} processing failed`, error)
          throw error
        }
      },
      {
        connection: this.connection,
        concurrency
      }
    )

    worker.on('completed', (job) => {
      logger.info(`Worker completed job ${job.id}`)
    })

    worker.on('failed', (job, error) => {
      logger.error(`Worker failed job ${job?.id}`, error)
    })

    worker.on('error', (error) => {
      logger.error(`Worker error`, error)
    })

    this.workers.set(queueName, worker)
    return worker
  }

  async addJob<T = any>(
    queueName: string,
    name: string,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    const queue = this.queues.get(queueName)

    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return await queue.add(name, data, options)
  }

  async addBulkJobs<T = any>(
    queueName: string,
    jobs: Array<{ name: string; data: T; options?: JobsOptions }>
  ): Promise<Job<T>[]> {
    const queue = this.queues.get(queueName)

    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return await queue.addBulk(jobs)
  }

  async getJob<T = any>(
    queueName: string,
    jobId: string
  ): Promise<Job<T> | undefined> {
    const queue = this.queues.get(queueName)

    if (!queue) {
      throw new Error(`Queue ${queueName} not found`)
    }

    return await queue.getJob(jobId)
  }

  async removeJob(queueName: string, jobId: string): Promise<void> {
    const job = await this.getJob(queueName, jobId)
    if (job) {
      await job.remove()
    }
  }

  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (queue) {
      await queue.pause()
    }
  }

  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName)
    if (queue) {
      await queue.resume()
    }
  }

  async cleanQueue(queueName: string, grace = 0): Promise<string[]> {
    const queue = this.queues.get(queueName)
    if (!queue) {
      return []
    }

    const jobs = await queue.clean(grace, 100)
    return jobs
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down queue manager...')

    for (const worker of this.workers.values()) {
      await worker.close()
    }

    for (const queue of this.queues.values()) {
      await queue.close()
    }

    for (const events of this.events.values()) {
      await events.close()
    }

    this.workers.clear()
    this.queues.clear()
    this.events.clear()

    logger.info('Queue manager shut down successfully')
  }

  getQueue(name: string): Queue | undefined {
    return this.queues.get(name)
  }

  getWorker(name: string): Worker | undefined {
    return this.workers.get(name)
  }

  getQueues(): Map<string, Queue> {
    return this.queues
  }

  getWorkers(): Map<string, Worker> {
    return this.workers
  }

  async add<T = any>(name: string, data: T, options?: JobsOptions): Promise<Job<T>> {
    if (!this.currentQueue) {
      throw new Error('No queue specified in constructor')
    }
    return await this.currentQueue.add(name, data, options)
  }

  process<T = any>(
    processor: (job: Job<T>) => Promise<any>,
    concurrency = 1
  ): Worker<T> {
    if (!this.queueName) {
      throw new Error('No queue name specified in constructor')
    }

    if (!this.currentWorker) {
      this.currentWorker = this.createWorker(this.queueName, processor, concurrency)
    }

    return this.currentWorker as Worker<T>
  }
}

export const queueManager = new QueueManager()