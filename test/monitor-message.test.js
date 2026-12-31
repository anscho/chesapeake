import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'mocha'
import minimist from 'minimist'
import sinon from 'sinon'
import datadog from '../controllers/datadog.js'
import baseCommand from '../view/tree/base-command.js'

describe('monitor message replace', () => {
  const replace = (...args) =>
    baseCommand.run(minimist(['monitor', 'message', 'replace', ...args]))
  let sandbox, get, put

  beforeEach(() => {
    sandbox = sinon.createSandbox()
    sandbox.stub(datadog, 'search_monitors').resolves([{ id: 124 }])
    get = sandbox.stub(datadog, 'get_monitor')
    put = sandbox.stub(datadog, 'put_monitor').resolves()
    sandbox.stub(process, 'exit').throws(new Error('process.exit'))
  })

  afterEach(() => sandbox.restore())

  it('accepts an empty replacement and removes only the first match', async () => {
    get.onFirstCall().resolves('{"message":"old old"}')
    get.onSecondCall().resolves('{"message":" old"}')
    await replace('old', '')
    sinon.assert.calledOnceWithExactly(put, 124, { message: ' old' })
  })

  it('still supports a non-empty replacement', async () => {
    get.onFirstCall().resolves('{"message":"old text"}')
    get.onSecondCall().resolves('{"message":"new text"}')
    await replace('old', 'new', '-m', '124')
    sinon.assert.calledOnceWithExactly(put, 124, { message: 'new text' })
  })

  it('rejects a read-back that still contains the original message', async () => {
    get.resolves('{"message":"old text"}')
    await assert.rejects(replace('old', '', '-m', '124'), /Monitor 124/)
    sinon.assert.calledOnceWithExactly(put, 124, { message: ' text' })
  })

  it('shows usage and exits before writing if the replacement is omitted', async () => {
    const log = sandbox.stub(console, 'log')
    await assert.rejects(replace('old'), /process\.exit/)
    sinon.assert.calledOnceWithExactly(process.exit, 1)
    assert.match(log.firstCall.args[0], /Usage: replace/)
    sinon.assert.notCalled(datadog.search_monitors)
    sinon.assert.notCalled(put)
  })
})
