 />
							))}
						</div>
					</ScrollArea>

					{/* Message Input */}
					<div className='p-3 border-t border-[#7ebab5]/20'>
						<div className='flex items-center gap-2'>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<Paperclip size={16} />
							</Button>
							<Input
								placeholder='Type a message...'
								className='flex-1 bg-[#1f2022]/50 border-[#7ebab5]/20 text-[#f6f5f5]'
								value={messageInput}
								onChange={(e) => setMessageInput(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter" && !e.shiftKey) {
										e.preventDefault();
										handleSendMessage();
									}
								}}
							/>
							<Button
								variant='ghost'
								size='icon'
								className='h-8 w-8 text-[#f6f5f5]/70 hover:text-[#7ebab5]'>
								<Smile size={16} />
							</Button>
							<Button
								className='bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]'
								onClick={handleSendMessage}
								disabled={!messageInput.trim()}>
								<Send size={16} className='mr-1' />
								Send
							</Button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
